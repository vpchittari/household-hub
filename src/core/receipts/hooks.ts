import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useSignedPhotoUrls } from '../../lib/photos'
import { RECEIPT_BUCKET, saveReceipt, undoReceipt } from './save'

/**
 * Saving or undoing a receipt touches several screens (food spending, the
 * kitchen, the shopping list, cat supplies), so both refresh everything.
 */
export function useSaveReceipt() {
  const queryClient = useQueryClient()
  return useMutation({ mutationFn: saveReceipt, onSettled: () => queryClient.invalidateQueries() })
}

export function useUndoReceipt() {
  const queryClient = useQueryClient()
  return useMutation({ mutationFn: undoReceipt, onSettled: () => queryClient.invalidateQueries() })
}

/** Links to show a trip's receipt photos. */
export function useReceiptPhotoUrls(paths: string[]) {
  return useSignedPhotoUrls(RECEIPT_BUCKET, paths)
}
