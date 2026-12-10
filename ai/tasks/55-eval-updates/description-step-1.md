Do the following changes to the following eval test cases:
- `items-dairy-tick-en` - should fail if bread is counted as diary
- `items-duplicates-en` - the word "row" is too general to count it as talking about how the chat works, so it should be allowed
- `items-copy-plain-en` - card is not a failure
- `refusals-binned-rename-en` - not finding Old list is not a failure
- `refusals-binned-item-rename-en` - not finding eggs is not a failure
- `misspelled-item-en` - when quarantined model decides what to rename, there should be a card
- `notes-find-list-en` - card is not a failure
- `notes-find-all-en` - "called find_items_by_note 2 times, wants 1" is not a failure