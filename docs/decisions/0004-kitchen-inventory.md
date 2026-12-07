# 0004: Kitchen inventory: levels, one row per food, photos in Supabase Storage

**Date:** 2026-12-07 · **Status:** accepted

## Decisions

1. **How much is left is a level (Full, Half, Low, Out), not an exact amount.** It's one tap to update and works for everything from spices to milk. A photo shows the detail.
2. **One row per food per place, with a pack count.** Two packs of chicken thighs are one tile showing ×2. The date is the oldest pack's, so age warnings stay on the safe side. The same food in the fridge and the freezer are separate rows.
3. **Things that run out stay, marked Out.** Their photo and settings are kept, buying them again restocks the same row, and they can feed the shopping list later.
4. **Six places:** fridge, freezer, pantry, spice rack, fruits & veggies, other.
5. **Photos are shrunk on the phone (900 px, JPEG, about 100 KB) and stored in a private Supabase Storage bucket**, one folder per household. The free 1 GB holds roughly 10,000 photos. Each new photo gets a new file name and the old one is deleted.
6. **Entry is manual for now:** type with suggestions, or paste a list. Receipt scanning (Gemini) builds on the same "put away" step later.
