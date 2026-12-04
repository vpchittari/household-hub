import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// Replace the real login calls so the test never touches the network.
vi.mock('../../core/auth/login', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../core/auth/login')>()
  return { ...real, logIn: vi.fn(), createAccount: vi.fn(async () => ({ needsEmailConfirmation: false })) }
})

import { createAccount, logIn } from '../../core/auth/login'
import { LoginScreen } from './LoginScreen'

describe('LoginScreen', () => {
  beforeEach(() => vi.clearAllMocks())

  it('logs in with email and password', async () => {
    const user = userEvent.setup()
    render(<LoginScreen />)

    const submit = screen.getByRole('button', { name: 'Log in' })
    expect(submit).toBeDisabled()
    await user.type(screen.getByLabelText('Email'), 'me@example.com')
    await user.type(screen.getByLabelText('Password'), 'secret')
    await user.click(submit)
    expect(logIn).toHaveBeenCalledWith('me@example.com', 'secret')
  })

  it('creates an account with a password of 8+ characters', async () => {
    const user = userEvent.setup()
    render(<LoginScreen />)
    await user.click(screen.getByRole('button', { name: /Create an account/ }))

    await user.type(screen.getByLabelText('Email'), 'me@example.com')
    await user.type(screen.getByLabelText('Password'), 'short')
    const submit = screen.getByRole('button', { name: 'Create account' })
    expect(submit).toBeDisabled()

    await user.type(screen.getByLabelText('Password'), '-enough')
    await user.click(submit)
    expect(createAccount).toHaveBeenCalledWith('me@example.com', 'short-enough')
    expect(screen.getByLabelText('Password')).toHaveAttribute('autocomplete', 'new-password')
  })

  it('explains when Supabase still wants an email confirmation', async () => {
    vi.mocked(createAccount).mockResolvedValueOnce({ needsEmailConfirmation: true })
    const user = userEvent.setup()
    render(<LoginScreen />)
    await user.click(screen.getByRole('button', { name: /Create an account/ }))
    await user.type(screen.getByLabelText('Email'), 'me@example.com')
    await user.type(screen.getByLabelText('Password'), 'long-password')
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByText(/waiting for an email confirmation/)).toBeInTheDocument()
  })

  it('shows the error from a failed login', async () => {
    vi.mocked(logIn).mockRejectedValueOnce(new Error('Invalid login credentials'))
    const user = userEvent.setup()
    render(<LoginScreen />)
    await user.type(screen.getByLabelText('Email'), 'me@example.com')
    await user.type(screen.getByLabelText('Password'), 'wrong')
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid login credentials')
  })
})
