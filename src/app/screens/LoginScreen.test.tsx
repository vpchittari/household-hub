import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// Replace the real login calls so the test never touches the network.
vi.mock('../../core/auth/emailCode', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../core/auth/emailCode')>()
  return { ...real, sendLoginEmail: vi.fn(), verifyLoginCode: vi.fn() }
})

import { sendLoginEmail, verifyLoginCode } from '../../core/auth/emailCode'
import { LoginScreen } from './LoginScreen'

describe('LoginScreen', () => {
  beforeEach(() => vi.clearAllMocks())

  it('asks for an email, then the code from that email', async () => {
    const user = userEvent.setup()
    render(<LoginScreen />)

    const send = screen.getByRole('button', { name: 'Email me a code' })
    expect(send).toBeDisabled()
    await user.type(screen.getByLabelText('Email'), 'me@example.com')
    await user.click(send)
    expect(sendLoginEmail).toHaveBeenCalledWith('me@example.com')

    expect(await screen.findByText(/We sent a code to/)).toBeInTheDocument()
    await user.type(screen.getByLabelText('Code from the email'), '123 456')
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    expect(verifyLoginCode).toHaveBeenCalledWith('me@example.com', '123 456')
  })

  it('shows the error if the email cannot be sent', async () => {
    vi.mocked(sendLoginEmail).mockRejectedValueOnce(new Error('Email rate limit exceeded'))
    const user = userEvent.setup()
    render(<LoginScreen />)
    await user.type(screen.getByLabelText('Email'), 'me@example.com')
    await user.click(screen.getByRole('button', { name: 'Email me a code' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Email rate limit exceeded')
  })
})
