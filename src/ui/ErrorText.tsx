import { errorMessage } from './errorMessage'

/** Shows an error message from a failed request, or nothing. */
export function ErrorText({ error }: { error: unknown }) {
  if (!error) return null
  return (
    <p role="alert" className="mt-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">
      {errorMessage(error)}
    </p>
  )
}
