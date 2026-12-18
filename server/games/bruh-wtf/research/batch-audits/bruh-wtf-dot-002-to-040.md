# Bruh wtf? editorial review for Dot Packs 002–040

Codex reviewed these drafts on 2026-12-18 under the owner’s standing batch instructions. All 975 were accepted, with 883 kept as submitted and 92 revised. None were rejected or retired. No player session or independent human playtest was recorded.

The cumulative archive matched the original submission for Pack 001. Its previously reviewed text and ledger entries were preserved. The 39 new files are production packs in format version 1, with 25 prompts per pack. The decision tables identify the final families and fingerprints. Original question IDs are unchanged.

## Coverage and audience

The new prompts use 975 distinct family IDs across 16 categories. Of the 975, 673 name one player, 225 name two and 77 name three. All can run in a three-player room. Short lines, captions and dialogue are common, especially in later packs. The review kept these where the actual joke differed. Future packs would benefit from more physical choices, objects and locations.

All entries are evergreen. No current trend, adult opt-in, sensitive personal disclosure or external reference is required. No entries carry the adult-content tag.

| Category | Added |
| --- | ---: |
| absurd-hypotheticals | 8 |
| competition | 85 |
| confessions | 22 |
| creative-chaos | 70 |
| fantasy-roles | 39 |
| fictional-worlds | 21 |
| friend-roasts | 75 |
| group-chaos | 98 |
| money | 67 |
| mystery | 66 |
| ordinary-life | 163 |
| pop-culture | 67 |
| social-flirting | 71 |
| survival-missions | 20 |
| technology | 53 |
| work-life | 50 |

## Overlap review

Compared with 150 production prompts including Pack 001, 11 development fixtures, 34 earlier rejection records, 10 reserved examples and the other new drafts. No normalized duplicates were found. These were the main editorial calls.

- `bruh-dot-009-001` and `bruh-dot-001-004` both feature applause. Kept the parking joke because the crowd is cheering for an unrelated event. The concert crowd rewards an audience member’s own actions.
- `bruh-dot-007-011` and `bruh-dot-001-007` both started with selling a saved place. Changed the queue into a club with a velvet rope and an entry fee. The bus question still asks what a friend took for a seat.
- `bruh-dot-021-009` now invites a comeback from an air drummer accused of playing too loud. In `bruh-dot-012-017` the player wins a place in a band while posing for a photo.
- `bruh-dot-030-001` asks for a future moment to put on a photo frame. `bruh-dot-001-003` asks for an excuse for a gift box full of air.
- `bruh-dot-030-018` now asks what the bartender delivers after mishearing a song. This separates it from the receipt lyrics in `bruh-dot-001-009`.
- `bruh-dot-036-003` asks for a leaf blower duo’s opening song. `dev-band-name` already asks for a band name.
- `bruh-dot-039-012` now has a dying phone bargain for its last call. The negative review was too close to `bruh-b002-24-phone-reviews-owner` and the rejected `bruh-b003-09-if-player1-were-an-app-what-one-star-review-wo`.
- `bruh-dot-003-024` asks for an unlikely place to cross. `bruh-dot-026-001` asks for the credentials to cross a puddle. Kept both.

## Validation

From the repository root, all 39 individual packs passed. Full validation passed for 44 packs and 1,136 prompts, including 11 development fixtures. There were no schema, text integrity, placeholder or exact duplicate findings. The game resolved every new prompt with three sample participants. The final production ID set matched the accepted history, and each new row matched its category, family and fingerprint.

```powershell
foreach ($i in 2..40) {
    $file = 'games/bruh-wtf/content/bruh-wtf-dot-' + $i.ToString('000') + '.json'
    npm.cmd --prefix server run validate:bruh-wtf -- $file
}
npm.cmd --prefix server run validate:bruh-wtf -- --all
```

## Decisions

### `content/bruh-wtf-dot-002.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-002-001 | accepted | creative-chaos | party-stealth-rolling-betrayal | quiet-party-entrance-object-rolls-ahead |
| bruh-dot-002-002 | accepted | ordinary-life | misaddressed-wave-recovery | cafe-wave-not-for-them |
| bruh-dot-002-003 | accepted | creative-chaos | handshake-paint-transfer | paint-handshake-next-print |
| bruh-dot-002-004 | accepted | ordinary-life | book-rescue-dedication | fake-dedication-saves-used-book |
| bruh-dot-002-005 | accepted | social-flirting | mistaken-celebrity-autograph | friend-ex-mistaken-for-star |
| bruh-dot-002-006 | accepted | technology | future-photo-avoidance | photo-booth-future-scare |
| bruh-dot-002-007 | accepted | pop-culture | bad-seat-side-show | outdoor-movie-bad-seat-bonus |
| bruh-dot-002-008 | accepted | money | no-budget-fine-dining-ritual | free-meal-fancy-service |
| bruh-dot-002-009 | accepted | work-life | nonemployee-resignation | new-manager-outside-resignation |
| bruh-dot-002-010 | accepted | mystery | magician-bag-ordinary-secret | magician-mixed-bag-nonprop |
| bruh-dot-002-011 | accepted | money | impromptu-spectacle-profiteer | light-fix-ticket-promise |
| bruh-dot-002-012 | accepted | fictional-worlds | miniature-adjacent-room | minibar-key-hidden-room |
| bruh-dot-002-013 | accepted | friend-roasts | trophy-made-before-dispute | window-seat-premade-trophy-engraving |
| bruh-dot-002-014 | accepted | group-chaos | deckchair-collapse-camera | deckchair-folds-during-posed-photo |
| bruh-dot-002-015 | accepted | creative-chaos | impossible-clean-landing | mug-bouncy-castle-upright |
| bruh-dot-002-016 | accepted | technology | dog-deliberate-phone-use | dog-chooses-app-purposefully |
| bruh-dot-002-017 | accepted | mystery | accidental-beacon-response | balcony-light-misread-signal |
| bruh-dot-002-018 | accepted (revised) | pop-culture | single-prop-horse-performance | school-play-solo-prop-horse |
| bruh-dot-002-019 | accepted (revised) | competition | silence-bet-postwin-bait | movie-silence-bet-temptation |
| bruh-dot-002-020 | accepted | confessions | shopper-thought-broadcast | headphones-shoe-shop-thought |
| bruh-dot-002-021 | accepted | social-flirting | disguised-date-commitment | date-escape-disguise-stays |
| bruh-dot-002-022 | accepted (revised) | fantasy-roles | scale-mismatch-splinter | giant-splinter-reveal |
| bruh-dot-002-023 | accepted | group-chaos | privacy-misread-timed-event | privacy-blinds-timer |
| bruh-dot-002-024 | accepted (revised) | creative-chaos | passport-photo-stowaway | passport-photo-extra-face |
| bruh-dot-002-025 | accepted | work-life | discarded-chair-parade-reuse | office-chair-parade-transformation |

### `content/bruh-wtf-dot-003.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-003-001 | accepted | technology | background-breaks-location-alibi | beach-filter-impossible-passerby |
| bruh-dot-003-002 | accepted (revised) | ordinary-life | snooze-by-proxy-bribe | snooze-bribe-under-door |
| bruh-dot-003-003 | accepted | friend-roasts | parrot-wins-with-repeat | parrot-argument-quote-victory |
| bruh-dot-003-004 | accepted | fantasy-roles | luck-attaches-to-clothes | borrowed-jacket-luck-kept-by-jacket |
| bruh-dot-003-005 | accepted | pop-culture | sports-call-household-tension | toddler-bowl-sofa-golf-call |
| bruh-dot-003-006 | accepted | ordinary-life | time-capsule-immediate-recovery | time-capsule-urgent-dig-up |
| bruh-dot-003-007 | accepted | mystery | mini-machine-staff-secret | laundromat-tiny-machine-load |
| bruh-dot-003-008 | accepted | pop-culture | cameo-confuses-genre | trailer-cameo-genre-change |
| bruh-dot-003-009 | accepted | ordinary-life | muted-appliance-unexpected-tell | secret-second-dinner-other-noise |
| bruh-dot-003-010 | accepted | group-chaos | demo-item-escapes-store | inflatable-mattress-leaves-during-demo |
| bruh-dot-003-011 | accepted | creative-chaos | bench-plaque-addresses-sitter | raffle-bench-plaque |
| bruh-dot-003-012 | accepted | ordinary-life | cookbook-index-avoidance-clue | cookbook-bookmarks-ingredient-aversion |
| bruh-dot-003-013 | accepted | technology | spoken-charging-trigger | phone-charge-socially-impossible-word |
| bruh-dot-003-014 | accepted | competition | blindfold-route-wrong-place | obstacle-course-off-course-reveal |
| bruh-dot-003-015 | accepted | ordinary-life | stolen-centerpiece-normalization | buffet-centerpiece-pass-as-normal |
| bruh-dot-003-016 | accepted | mystery | accidental-stain-is-map | desk-coffee-ring-destination |
| bruh-dot-003-017 | accepted | mystery | arcade-prizes-get-personal | claw-machine-personal-possession-second-clue |
| bruh-dot-003-018 | accepted | creative-chaos | band-follows-literal-footsteps | marching-band-breaks-formation-route |
| bruh-dot-003-019 | accepted | money | mystery-buy-bad-repeat | coin-envelope-contents-demand-repeat |
| bruh-dot-003-020 | accepted | mystery | rear-view-police-sketch | witness-rear-sketch-dark-detail |
| bruh-dot-003-021 | accepted | work-life | chair-sink-interview-break | sinking-chair-interview-question |
| bruh-dot-003-022 | accepted | group-chaos | ribbon-cutting-immediate-reversal | ribbon-cutting-regret-reveal |
| bruh-dot-003-023 | accepted | competition | one-runner-crowd-conversion | solo-runner-chant-catches |
| bruh-dot-003-024 | accepted | absurd-hypotheticals | crossing-guard-displaced-duty | crossing-guard-not-road |
| bruh-dot-003-025 | accepted | mystery | animals-coordinate-delivery | pigeons-same-delivery-every-beak |

### `content/bruh-wtf-dot-004.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-004-001 | accepted (revised) | competition | silent-stare-distraction | staring-contest-mouthed-distraction |
| bruh-dot-004-002 | accepted | creative-chaos | fake-parking-spot-wrong-vehicle | painted-spot-unwanted-parker |
| bruh-dot-004-003 | accepted | friend-roasts | apology-assembled-from-magnets | fridge-magnet-apology |
| bruh-dot-004-004 | accepted | work-life | queue-triage-tipping-point | checkout-chooses-queue |
| bruh-dot-004-005 | accepted | technology | fridge-remote-breakfast-rewind | remote-rewind-breakfast |
| bruh-dot-004-006 | accepted | social-flirting | dj-repeats-too-honest-motive | song-dedication-honest-reason |
| bruh-dot-004-007 | accepted | creative-chaos | slide-sequential-object-escalation | playground-slide-second-object |
| bruh-dot-004-008 | accepted | ordinary-life | fake-vegetable-storage-payment | snack-hiding-bag-payment |
| bruh-dot-004-009 | accepted | competition | minigolf-literal-shortcut | mini-golf-ball-exit |
| bruh-dot-004-010 | accepted | fantasy-roles | umbrella-indoor-haunt | haunted-umbrella-lobby-behavior |
| bruh-dot-004-011 | accepted (revised) | ordinary-life | quiet-shoe-muffling | sneak-home-shoe-cover |
| bruh-dot-004-012 | accepted | friend-roasts | barber-reference-wrong-feature | barber-photo-circle-not-hair |
| bruh-dot-004-013 | accepted | technology | waiter-loop-break | robot-waiter-plate-loop |
| bruh-dot-004-014 | accepted | ordinary-life | living-room-interview-arrival | door-facing-sofa-visitor-interview |
| bruh-dot-004-015 | accepted (revised) | group-chaos | rain-alternate-foot-shield | last-umbrella-footwear-rescue |
| bruh-dot-004-016 | accepted | social-flirting | aquarium-empty-tank-date-cover | aquarium-date-empty-tank |
| bruh-dot-004-017 | accepted | mystery | unknown-deal-payment-reveal | stranger-handshake-unearned-payment |
| bruh-dot-004-018 | accepted | ordinary-life | leftovers-false-label-backfires | leftovers-friend-name-backfire |
| bruh-dot-004-019 | accepted | pop-culture | live-stall-counting-distraction | tv-time-filler-audience-count |
| bruh-dot-004-020 | accepted | money | future-invoice-avert-expense | fortune-teller-invoice-cancel-item |
| bruh-dot-004-021 | accepted | group-chaos | cake-bakery-invite-transcription | invitation-cake-wrong-text |
| bruh-dot-004-022 | accepted | ordinary-life | toddler-task-literal-misdirection | toddler-puts-shoes-wrong-place |
| bruh-dot-004-023 | accepted | social-flirting | silent-retreat-under-table-reveal | silent-retreat-dinner-break-silence |
| bruh-dot-004-024 | accepted | competition | trophy-forecasts-next-victory | engraver-adds-future-win |
| bruh-dot-004-025 | accepted | creative-chaos | sleeping-balloon-ad-hijack | street-fair-balloon-sleep-ad |

### `content/bruh-wtf-dot-005.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-005-001 | accepted | ordinary-life | suitcase-single-purpose | bargain-suitcase-one-usable-item |
| bruh-dot-005-002 | accepted | work-life | server-keeps-disputed-dessert | restaurant-two-birthdays-one-dessert |
| bruh-dot-005-003 | accepted | money | chair-sale-unspoken-defect | rival-bidders-hidden-chair-problem |
| bruh-dot-005-004 | accepted | creative-chaos | kite-unplanned-reassignment | borrowed-kite-unusual-use |
| bruh-dot-005-005 | accepted | work-life | outgoing-receptionist-petty-training | front-desk-replacement-taught-wrong |
| bruh-dot-005-006 | accepted | competition | winner-mistake-speech-recovery | wrong-winner-onstage-pivot |
| bruh-dot-005-007 | accepted | competition | skill-record-without-required-input | arcade-high-score-no-controls |
| bruh-dot-005-008 | accepted | social-flirting | waiter-seat-swap-misread | date-seat-swap-waiter-remark |
| bruh-dot-005-009 | accepted | ordinary-life | pillow-substitute-pressure-test | missing-sofa-pillow-decoy |
| bruh-dot-005-010 | accepted | ordinary-life | visitor-unfazed-by-odd-costume | one-skate-doorstep-borrow |
| bruh-dot-005-011 | accepted | fictional-worlds | fortune-cookie-past-error | backward-fortune-petty-correction |
| bruh-dot-005-012 | accepted | group-chaos | tea-sugar-container-wrong-contents | tea-sugar-jar-mixup |
| bruh-dot-005-013 | accepted | competition | medal-inherited-by-fish | fish-keeps-human-winning-medal |
| bruh-dot-005-014 | accepted | money | discount-menu-dignity-trade | restaurant-secret-cheap-menu-cost |
| bruh-dot-005-015 | accepted | confessions | accidental-affection-reciprocated | wrong-call-love-you-grandma |
| bruh-dot-005-016 | accepted | mystery | dog-status-envelope-reveal | walker-learns-dog-new-status |
| bruh-dot-005-017 | accepted | technology | toy-register-age-gate | toy-register-human-test |
| bruh-dot-005-018 | accepted | money | damage-repaid-in-weekly-favor | broken-vase-tuesday-debt |
| bruh-dot-005-019 | accepted | ordinary-life | moving-help-veto-single-item | moving-day-what-does-not-go |
| bruh-dot-005-020 | accepted | ordinary-life | ice-pop-stick-identity | ice-pop-stick-after-melt |
| bruh-dot-005-021 | accepted (revised) | competition | stopwatch-staircase-recount | stairs-timed-attempt-recount |
| bruh-dot-005-022 | accepted | ordinary-life | sleeping-passenger-note | bus-sleeper-extra-missed-event |
| bruh-dot-005-023 | accepted | social-flirting | ink-test-breakup-letter | breakup-letter-pen-test |
| bruh-dot-005-024 | accepted | pop-culture | silent-pianist-improv-applause | rehearsal-pianist-silence-save |
| bruh-dot-005-025 | accepted | competition | snail-race-sabotage-by-snack | sidewalk-snail-bet-snack |

### `content/bruh-wtf-dot-006.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-006-001 | accepted | confessions | mirror-argument-real-reply | bathroom-rehearsal-heard |
| bruh-dot-006-002 | accepted | friend-roasts | wig-at-haircut-friend-cover | salon-wig-aware-friend |
| bruh-dot-006-003 | accepted | mystery | pet-carrier-alibi-contents | cat-carrier-landlord-cover |
| bruh-dot-006-004 | accepted | competition | award-sash-from-other-contest | wrong-sash-prize-announcement |
| bruh-dot-006-005 | accepted | creative-chaos | trip-becomes-dance-entry | dance-circle-recovered-trip |
| bruh-dot-006-006 | accepted | technology | doorbell-neighborhood-whisper-ritual | whisper-bell-visitor-response |
| bruh-dot-006-007 | accepted | group-chaos | protective-gear-dinner-history | dinner-bike-helmet-precaution |
| bruh-dot-006-008 | accepted | money | napkin-contract-split-cost | napkin-signature-awkward-split |
| bruh-dot-006-009 | accepted | ordinary-life | hidden-space-perk | behind-vending-machine-stay |
| bruh-dot-006-010 | accepted | ordinary-life | last-boarding-passenger-saves-cabin | plane-last-boarder-applause |
| bruh-dot-006-011 | accepted | competition | dance-ceasefire-provocation | rival-dancers-nontouch-truce-break |
| bruh-dot-006-012 | accepted | absurd-hypotheticals | permanent-falling-object-repurposed | glass-suspended-three-days |
| bruh-dot-006-013 | accepted | confessions | wedding-witness-narrow-testimony | guestbook-witness-limits-claim |
| bruh-dot-006-014 | accepted (revised) | work-life | partial-formality-forced-reveal | suit-pajamas-favor-exposes |
| bruh-dot-006-015 | accepted | fictional-worlds | split-pizza-different-personalities | half-pizza-grumpy-refusal |
| bruh-dot-006-016 | accepted | friend-roasts | portrait-exaggeration-embraced | memory-portrait-bigger-detail |
| bruh-dot-006-017 | accepted | money | lemonade-stand-barter-shift | lemonade-stand-noncash-payment |
| bruh-dot-006-018 | accepted | mystery | hidden-compartment-warning-next | library-desk-first-note-stops-search |
| bruh-dot-006-019 | accepted | group-chaos | trapdoor-direction-flip | trapdoor-something-rises |
| bruh-dot-006-020 | accepted (revised) | pop-culture | spectator-catch-press-conference | cricket-fan-catch-media-boast |
| bruh-dot-006-021 | accepted | mystery | cleaner-recognizes-stuffed-toy | dry-cleaned-toy-recognition-tag |
| bruh-dot-006-022 | accepted | social-flirting | romantic-speech-meter-countdown | scenic-date-parking-expiry |
| bruh-dot-006-023 | accepted | competition | normal-clothes-win-costume | ordinary-outfit-costume-award |
| bruh-dot-006-024 | accepted | ordinary-life | watering-favor-reciprocity | plant-watering-unexpected-return-favor |
| bruh-dot-006-025 | accepted | fantasy-roles | bent-borrowed-ghost-spoon | ghost-scoop-bends-spoon |

### `content/bruh-wtf-dot-007.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-007-001 | accepted | social-flirting | bouquet-caught-with-odd-tool | coat-hanger-bouquet-alibi |
| bruh-dot-007-002 | accepted | work-life | office-window-anti-wave-defense | window-office-wave-deterrent |
| bruh-dot-007-003 | accepted | money | paid-return-location-pileup | repeat-trip-location-coin-pile |
| bruh-dot-007-004 | accepted | creative-chaos | object-dance-partner-outperforms | replacement-dance-partner-leads |
| bruh-dot-007-005 | accepted | mystery | clock-alarm-held-hostage | stopped-clock-note-demand |
| bruh-dot-007-006 | accepted | mystery | curtain-street-audience | whole-street-waits-behind-curtain |
| bruh-dot-007-007 | accepted | ordinary-life | oversized-instrument-disguise | bus-driver-coat-instrument |
| bruh-dot-007-008 | accepted | money | boat-sale-seller-included | boat-seller-wont-exit |
| bruh-dot-007-009 | accepted | group-chaos | unexpected-spotlight-entrance | one-spotlight-wrong-person-object |
| bruh-dot-007-010 | accepted | mystery | lost-shoe-loyalty-clue | lost-left-shoe-owner-secret |
| bruh-dot-007-011 | accepted (revised) | money | queue-spot-becomes-vip-club | velvet-rope-queue-entry-price |
| bruh-dot-007-012 | accepted | ordinary-life | drive-through-mistaken-regular | drive-through-wrong-usual |
| bruh-dot-007-013 | accepted | work-life | borrowed-blazer-pocket-derailment | speech-blazer-pocket-surprise |
| bruh-dot-007-014 | accepted | social-flirting | love-fortune-deal-breaker | psychic-refund-soulmate-detail |
| bruh-dot-007-015 | accepted | mystery | detector-target-retreats | beach-detector-fleeing-find |
| bruh-dot-007-016 | accepted | group-chaos | relay-handoff-refusal-prop | baton-material-splits-team |
| bruh-dot-007-017 | accepted | mystery | unexpected-visitor-specific-tidying | warm-couch-visitor-tidies |
| bruh-dot-007-018 | accepted | friend-roasts | board-game-loss-household-retaliation | one-point-loss-household-revenge |
| bruh-dot-007-019 | accepted | absurd-hypotheticals | future-gift-timing-note | self-gift-timing-message |
| bruh-dot-007-020 | accepted (revised) | friend-roasts | sandwich-division-cheat | sandwich-bias-cut-shape |
| bruh-dot-007-021 | accepted | pop-culture | dance-progress-music-threat | dance-turn-instructor-music-threat |
| bruh-dot-007-022 | accepted | ordinary-life | wake-up-whisper-forbidden-line | hotel-whisper-one-phrase-banned |
| bruh-dot-007-023 | accepted | technology | child-game-ringer-leverage | kid-finishes-level-under-condition |
| bruh-dot-007-024 | accepted | ordinary-life | restaurant-lid-sound-prompts-spoon | covered-dish-sound-needs-spoon |
| bruh-dot-007-025 | accepted | ordinary-life | ladder-oneup-bait | neighbor-baited-into-taller-ladder |

### `content/bruh-wtf-dot-008.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-008-001 | accepted | ordinary-life | dentist-preemptive-double-surrender | dentist-both-hands-before-start |
| bruh-dot-008-002 | accepted | friend-roasts | recipe-sale-sabotage-step | family-recipe-extra-wrong-step |
| bruh-dot-008-003 | accepted | ordinary-life | school-portrait-background-steals-show | school-photo-others-want-background |
| bruh-dot-008-004 | accepted (revised) | technology | robot-parcel-identity-ambiguity | robot-collects-for-itself |
| bruh-dot-008-005 | accepted | friend-roasts | escape-call-public-improv | speakerphone-fake-emergency-opening |
| bruh-dot-008-006 | accepted | friend-roasts | dispute-disarmed-by-shared-sight | fighting-pair-chairs-redirect |
| bruh-dot-008-007 | accepted | mystery | bowling-ball-hidden-note | bowling-ball-finger-hole-message |
| bruh-dot-008-008 | accepted (revised) | competition | produce-weigh-in-cheat | pumpkin-weigh-in-shoes-off |
| bruh-dot-008-009 | accepted | fantasy-roles | castle-escape-via-art-mistake | castle-painting-pose |
| bruh-dot-008-010 | accepted | creative-chaos | weather-reporter-states-unseen-threat | rain-report-gets-crowd-looking-up |
| bruh-dot-008-011 | accepted | group-chaos | picnic-blanket-underneath-request | blanket-weight-trapped-friend-asks |
| bruh-dot-008-012 | accepted | ordinary-life | toy-car-ticket-playalong | toy-parking-ticket-response |
| bruh-dot-008-013 | accepted | confessions | diary-reader-changed-habit | diary-read-leaks-through-behavior |
| bruh-dot-008-014 | accepted | fictional-worlds | book-squeak-word-trigger | library-book-trigger-word |
| bruh-dot-008-015 | accepted | technology | taxi-fare-reverse-trigger | taxi-meter-game-reverse |
| bruh-dot-008-016 | accepted | creative-chaos | costume-used-literally | traffic-cone-guest-gets-shift |
| bruh-dot-008-017 | accepted | work-life | defective-shoes-get-wearer-hired | squeak-return-turns-job-audition |
| bruh-dot-008-018 | accepted | money | magic-wallet-reverse-favor | wallet-magic-requested-return |
| bruh-dot-008-019 | accepted | ordinary-life | telescope-kitchen-peeping-at-text | kitchen-telescope-readable-target |
| bruh-dot-008-020 | accepted | group-chaos | wedding-dance-emergency-direction | wedding-opener-mic-grab-command |
| bruh-dot-008-021 | accepted | friend-roasts | fake-car-damage-note-pivot | parked-car-fake-collision-reveal |
| bruh-dot-008-022 | accepted | ordinary-life | guestbook-indirect-party-exit | guestbook-signal-last-guest |
| bruh-dot-008-023 | accepted | work-life | elevator-announcement-personal-insertion | elevator-voice-recording-improvisation |
| bruh-dot-008-024 | accepted | mystery | fan-letter-physical-proof | biggest-fan-unusual-enclosure |
| bruh-dot-008-025 | accepted | ordinary-life | sleep-noise-conditional-bargain | snore-stop-awake-demand |

### `content/bruh-wtf-dot-009.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-009-001 | accepted | ordinary-life | mistaken-applause-source | parallel-parking-claims-nearby-applause |
| bruh-dot-009-002 | accepted | mystery | personalized-object-denied-to-owner | flea-market-named-cup-refusal |
| bruh-dot-009-003 | accepted | pop-culture | offcamera-taster-one-word-review | cooking-tutorial-taster-one-word |
| bruh-dot-009-004 | accepted (revised) | fantasy-roles | knighting-ceremony-substitute | sword-miss-knight-uses-household-item |
| bruh-dot-009-005 | accepted | pop-culture | cinema-awkward-squeeze-interrupted | movie-dialogue-stops-row-squeeze |
| bruh-dot-009-006 | accepted | ordinary-life | tour-guide-covers-wrong-stop | walking-tour-improvised-legend |
| bruh-dot-009-007 | accepted | creative-chaos | toast-interrupted-by-hot-object | hot-potato-toast-improv |
| bruh-dot-009-008 | accepted | ordinary-life | elongated-utensil-opportunism | long-spoon-seated-theft |
| bruh-dot-009-009 | accepted | group-chaos | mascot-head-traps-speaker | locked-change-room-mascot-intro |
| bruh-dot-009-010 | accepted | ordinary-life | paint-name-provokes-use | paint-color-name-picked-for-spite |
| bruh-dot-009-011 | accepted | social-flirting | booking-word-misread-as-celebration | restaurant-booking-extra-word-candles |
| bruh-dot-009-012 | accepted | fictional-worlds | sandcastle-doorbell-invocation | sandcastle-bell-wrong-visitor |
| bruh-dot-009-013 | accepted | competition | replay-shows-illegal-hand-gesture | hand-game-replay-referee-quits |
| bruh-dot-009-014 | accepted | group-chaos | early-departure-news-proves-right | party-first-home-host-text |
| bruh-dot-009-015 | accepted | mystery | borrowed-bike-seat-evidence | bike-seat-clue-to-friend-use |
| bruh-dot-009-016 | accepted | work-life | meeting-scheduled-to-exploit-snacks | free-snacks-459-meeting |
| bruh-dot-009-017 | accepted | work-life | two-offers-selective-acceptance | accept-sandwich-not-job |
| bruh-dot-009-018 | accepted | absurd-hypotheticals | shy-dog-petting-decoy | dog-brings-petting-proxy |
| bruh-dot-009-019 | accepted | group-chaos | pancake-stack-cake-substitution | pancake-stack-wrong-candle |
| bruh-dot-009-020 | accepted | mystery | wrong-trip-key-reward | vacation-wrong-key-benefit |
| bruh-dot-009-021 | accepted | competition | sport-intro-without-naming-it | contestant-intro-evasive-sport |
| bruh-dot-009-022 | accepted | social-flirting | literal-time-flirt-return | flirt-seconds-since-last-spoke |
| bruh-dot-009-023 | accepted | friend-roasts | animals-side-with-antifeeder | pigeon-allegiance-surprises-feeder |
| bruh-dot-009-024 | accepted | money | window-repair-personal-add-on | window-repair-surprise-line-item |
| bruh-dot-009-025 | accepted | friend-roasts | assertiveness-practice-impossible-refusal | role-play-boundary-test |

### `content/bruh-wtf-dot-010.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-010-001 | accepted | social-flirting | pretend-accent-loop-break | fries-order-shared-accent-fails |
| bruh-dot-010-002 | accepted | pop-culture | audience-commandeers-beat | wrong-clap-crowd-performer-recovery |
| bruh-dot-010-003 | accepted (revised) | ordinary-life | apology-dessert-crowd-refusal | apology-dessert-server-veto |
| bruh-dot-010-004 | accepted | technology | last-battery-domestic-proof | last-photo-kitchen-debate |
| bruh-dot-010-005 | accepted | money | free-item-paid-to-keep | unwanted-free-item-return-tip |
| bruh-dot-010-006 | accepted | ordinary-life | fancy-coat-goat-attraction | goat-line-nonfood-coat-target |
| bruh-dot-010-007 | accepted | friend-roasts | height-advantage-compliment-ransom | high-shelf-help-flattery |
| bruh-dot-010-008 | accepted | technology | selective-mute-daily-minute | silence-subscription-reliable-use |
| bruh-dot-010-009 | accepted | mystery | crossword-clues-about-last-night | personal-yesterday-crossword |
| bruh-dot-010-010 | accepted | ordinary-life | napkin-substitute-bribe-refusal | bakery-napkin-refused-substitute |
| bruh-dot-010-011 | accepted | ordinary-life | unheard-test-sound-investigation | hearing-test-sound-beyond-test |
| bruh-dot-010-012 | accepted | group-chaos | wig-claimed-before-intended-recipient | wig-first-wearer-wrong-owner |
| bruh-dot-010-013 | accepted | social-flirting | flirt-message-on-dog-treat | date-question-biscuit-note |
| bruh-dot-010-014 | accepted | confessions | bad-decision-resale-value | bad-decision-pennies-valuation |
| bruh-dot-010-015 | accepted | social-flirting | surprise-betrayed-by-scent | closed-eyes-surprise-smell |
| bruh-dot-010-016 | accepted | competition | photo-only-athlete-hidden-goal | race-photographer-no-shoes-motive |
| bruh-dot-010-017 | accepted | group-chaos | formal-pool-ceremony-object | formal-guest-paddling-pool-ritual |
| bruh-dot-010-018 | accepted | social-flirting | awkward-date-prop-justified | stapler-first-date-use |
| bruh-dot-010-019 | accepted | money | coin-lands-edge-third-outcome | coffee-coin-edge-payment |
| bruh-dot-010-020 | accepted (revised) | creative-chaos | delivery-redirect-as-prank | door-race-fake-collection |
| bruh-dot-010-021 | accepted | pop-culture | dressing-room-tidying-sabotage | lead-actor-essential-trashed |
| bruh-dot-010-022 | accepted | ordinary-life | long-cable-neighbor-transport | neighbor-peace-gift-along-charger |
| bruh-dot-010-023 | accepted (revised) | social-flirting | invite-friend-under-social-constraint | dinner-plus-one-recognition-ban |
| bruh-dot-010-024 | accepted | ordinary-life | borrowed-damage-reframed-upgrade | ladder-return-missing-rung |
| bruh-dot-010-025 | accepted | creative-chaos | erupting-model-improvised-stop | science-fair-volcano-stopped-by-stranger |

### `content/bruh-wtf-dot-011.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-011-001 | accepted (revised) | creative-chaos | descending-balloon-stopped | birthday-balloon-keeps-dropping |
| bruh-dot-011-002 | accepted | money | missing-takeout-driver-makes-good | delivery-driver-replacement-offer |
| bruh-dot-011-003 | accepted | group-chaos | simple-clue-unending-gesture | charades-easy-clue-impossible-gesture |
| bruh-dot-011-004 | accepted | ordinary-life | banter-tip-changes-song | busker-noncash-tip-changes-set |
| bruh-dot-011-005 | accepted | pop-culture | autograph-arrow-points-at-something | celebrity-signature-strange-arrow |
| bruh-dot-011-006 | accepted | ordinary-life | product-complaint-unrelated-to-quality | bread-behavior-returns-desk |
| bruh-dot-011-007 | accepted | creative-chaos | entrance-rehearsal-sound-sabotage | grand-entry-repeated-household-noise |
| bruh-dot-011-008 | accepted | ordinary-life | lifeguard-chair-pantry-access | pantry-lifeguard-seat-target |
| bruh-dot-011-009 | accepted | social-flirting | first-timer-fake-regular-request | new-customer-asks-for-again |
| bruh-dot-011-010 | accepted | social-flirting | waiter-whisper-false-translation | restaurant-whisper-friend-translation |
| bruh-dot-011-011 | accepted | group-chaos | line-guard-special-dry-item | laundry-line-dry-thing-guarded |
| bruh-dot-011-012 | accepted | competition | cutout-mistaken-for-winner | winner-cutout-handshake-question |
| bruh-dot-011-013 | accepted | money | silent-auction-social-escape-bid | one-bid-to-escape-conversation |
| bruh-dot-011-014 | accepted | ordinary-life | uninvited-chair-claim | late-rsvp-fake-place-card |
| bruh-dot-011-015 | accepted | group-chaos | hiding-while-eating-noisy-food | test-hiding-spot-snack-giveaway |
| bruh-dot-011-016 | accepted | absurd-hypotheticals | mismatched-gloves-split-skills | left-glove-unique-skill |
| bruh-dot-011-017 | accepted | group-chaos | mural-corner-becomes-premium | mural-reveal-one-corner-paywall |
| bruh-dot-011-018 | accepted | ordinary-life | dare-meal-passed-at-sight | brave-dinner-side-scares |
| bruh-dot-011-019 | accepted | social-flirting | date-air-quotes-dealbreaker | date-finger-quotes-bill-trigger |
| bruh-dot-011-020 | accepted (revised) | competition | impartiality-break-on-proxy-move | chess-proxy-move-judge-replaced |
| bruh-dot-011-021 | accepted | money | missing-dog-noncash-reward | lost-dog-reward-instead-of-cash |
| bruh-dot-011-022 | accepted | ordinary-life | class-spectacle-hallway-seat | classroom-mystery-watch-from-outside |
| bruh-dot-011-023 | accepted (revised) | friend-roasts | door-courtesy-mistaken-status | last-door-holder-mistaken-job |
| bruh-dot-011-024 | accepted | fictional-worlds | music-box-lyric-veto | junk-sale-music-box-one-lyric |
| bruh-dot-011-025 | accepted | group-chaos | literal-half-room-divider | bathroom-boundary-splits-thing |

### `content/bruh-wtf-dot-012.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-012-001 | accepted | confessions | alibi-receipt-lists-damning-extra | cake-denial-damning-receipt |
| bruh-dot-012-002 | accepted | social-flirting | regular-ritual-revealed-on-date | first-date-daily-customer-surprise |
| bruh-dot-012-003 | accepted | ordinary-life | bag-has-better-travel-rights | ticketed-backpack-steals-reserved-seat |
| bruh-dot-012-004 | accepted | mystery | wishbone-contest-forensics | wishbone-tug-cheating-proof |
| bruh-dot-012-005 | accepted | competition | parade-rain-adapted-to-competition | rainy-parade-repurposed-event |
| bruh-dot-012-006 | accepted | ordinary-life | camouflage-mistaken-for-curtains | matching-curtain-guest-request |
| bruh-dot-012-007 | accepted | technology | skip-tutorial-immediate-payback | skipped-game-tutorial-first-popup |
| bruh-dot-012-008 | accepted | group-chaos | toast-salute-prop-steals-room | toast-third-raises-unexpected-object |
| bruh-dot-012-009 | accepted | mystery | lost-medal-title-temptation | cloakroom-medal-feat-worthy-of-wearing |
| bruh-dot-012-010 | accepted | friend-roasts | do-not-touch-sign-personalized | private-exclusion-on-public-sign |
| bruh-dot-012-011 | accepted | work-life | haunted-printer-signature-incentive | unplugged-printer-page-to-sign |
| bruh-dot-012-012 | accepted | ordinary-life | forgotten-shoes-ferry-message | shoeless-dock-message-captain |
| bruh-dot-012-013 | accepted | fantasy-roles | one-word-doorway-ambiguity | room-description-teleport-mistake |
| bruh-dot-012-014 | accepted | pop-culture | promotional-item-identifies-sponsor | mystery-sponsor-gift-bag-clue |
| bruh-dot-012-015 | accepted | competition | foreign-puzzle-piece-distractor | dinner-puzzle-foreign-piece |
| bruh-dot-012-016 | accepted | social-flirting | speed-date-friend-supplies-identifier | speed-dating-nameless-tag |
| bruh-dot-012-017 | accepted | pop-culture | silent-instrument-contribution | band-photo-prop-wins-invite |
| bruh-dot-012-018 | accepted | money | fun-based-billing-counterclaim | dinner-bill-fun-refund |
| bruh-dot-012-019 | accepted | ordinary-life | last-bite-size-mismatch | last-bite-served-needs-measure |
| bruh-dot-012-020 | accepted | group-chaos | preopening-receipt-impossible-purchase | early-customer-previous-receipt |
| bruh-dot-012-021 | accepted | social-flirting | romantic-dimmer-wrong-control | date-lighting-switch-backfire |
| bruh-dot-012-022 | accepted | money | laundry-machine-accepts-substitute | coin-short-laundry-noncash-token |
| bruh-dot-012-023 | accepted | survival-missions | walking-group-unexpected-intensity | slow-walking-group-regret-command |
| bruh-dot-012-024 | accepted | pop-culture | bouquet-contains-stage-rescue | stage-debut-bouquet-prop-save |
| bruh-dot-012-025 | accepted | work-life | perfect-grade-private-request | perfect-test-after-class-request |

### `content/bruh-wtf-dot-013.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-013-001 | accepted | group-chaos | spoon-thief-triggers-house-rule | human-spoon-bandit-new-pinned-rule |
| bruh-dot-013-002 | accepted | mystery | wedding-card-under-chair-message | wedding-card-noncash-chair-clue |
| bruh-dot-013-003 | accepted | competition | rage-quit-immediate-conditions | game-rage-quit-bargaining-restart |
| bruh-dot-013-004 | accepted | pop-culture | forbidden-triangle-play-trigger | musician-triangle-only-hit-provocation |
| bruh-dot-013-005 | accepted | social-flirting | breakup-playlist-nonmusic | breakup-voice-track-title |
| bruh-dot-013-006 | accepted | fictional-worlds | speaking-egg-delays-crack | egg-voice-post-minute-line |
| bruh-dot-013-007 | accepted | work-life | clown-rehearsal-unwanted-extra | clown-note-unwanted-prop |
| bruh-dot-013-008 | accepted | technology | human-loading-message-improv | offline-human-impatient-loading-text |
| bruh-dot-013-009 | accepted | social-flirting | wrong-bride-call-stall | bride-call-no-bride-keep-on-line |
| bruh-dot-013-010 | accepted | money | raffle-prize-bad-swap-pitch | raffle-prize-friend-trade |
| bruh-dot-013-011 | accepted | survival-missions | escape-room-stay-motive | third-friend-wants-no-escape |
| bruh-dot-013-012 | accepted | money | everything-sale-clerk-boundary | clearance-sign-refusal |
| bruh-dot-013-013 | accepted | competition | victory-chorus-after-blowout | mascot-loss-victory-song |
| bruh-dot-013-014 | accepted | mystery | bedside-paper-plane-not-romantic | dawn-pillow-plane-message |
| bruh-dot-013-015 | accepted | friend-roasts | stolen-sandwich-tracking-spoof | picnic-sandwich-fake-location-alert |
| bruh-dot-013-016 | accepted | group-chaos | third-person-pays-to-end-order | counter-order-silenced-by-third |
| bruh-dot-013-017 | accepted | technology | assistant-inappropriate-polite-laugh | voice-clone-laugh-wrong-question |
| bruh-dot-013-018 | accepted | technology | mood-lock-performed-excitement | grocery-door-performed-thrill |
| bruh-dot-013-019 | accepted | pop-culture | navigation-announcement-sports-double-read | stadium-hears-navigation-phone |
| bruh-dot-013-020 | accepted | creative-chaos | human-sings-back-rooster-alarm | rooster-window-musical-retaliation |
| bruh-dot-013-021 | accepted | ordinary-life | free-sample-traps-shopper-in-lesson | sample-to-lesson-review |
| bruh-dot-013-022 | accepted | mystery | found-glove-rented-for-one-task | pawned-glove-unexpected-use |
| bruh-dot-013-023 | accepted | money | landlord-card-ruins-greeting | landlord-birthday-card-pivot |
| bruh-dot-013-024 | accepted (revised) | ordinary-life | single-garnish-complaint | garnish-return-defended |
| bruh-dot-013-025 | accepted | technology | virtual-pet-weekend-side-effect | tamagotchi-pet-sitting-condition |

### `content/bruh-wtf-dot-014.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-014-001 | accepted | ordinary-life | rental-bike-message-stops-cyclist | downhill-bike-three-word-deterrent |
| bruh-dot-014-002 | accepted | confessions | self-birthday-cake-cover-blown | baker-solves-fake-name |
| bruh-dot-014-003 | accepted | pop-culture | cinema-argument-treated-as-audition | usher-casts-fighting-audience |
| bruh-dot-014-004 | accepted | competition | unearned-race-award-speech | shortcut-race-acceptance-line-two |
| bruh-dot-014-005 | accepted | mystery | coat-check-returns-scale-copy | cloakroom-doll-sized-jacket |
| bruh-dot-014-006 | accepted | group-chaos | piano-performance-mouthed-correction | page-turner-piano-third-correction |
| bruh-dot-014-007 | accepted | ordinary-life | welcome-mat-accidental-theft-note | new-neighbor-mat-stuck-to-shoe |
| bruh-dot-014-008 | accepted | technology | saved-audio-borrowed-headphones | headphones-single-saved-audio-title |
| bruh-dot-014-009 | accepted | money | limelight-stealing-temporary-sign | lemonade-stand-five-minute-crowd-sign |
| bruh-dot-014-010 | accepted | confessions | photo-attendee-denies-attendance | wedding-photo-excused-absence |
| bruh-dot-014-011 | accepted | competition | inventors-lose-own-game-chant | kids-game-loss-chant-no-score |
| bruh-dot-014-012 | accepted | ordinary-life | banal-dinner-action-treated-as-show | dropped-fork-applause-follow-up |
| bruh-dot-014-013 | accepted | fantasy-roles | haunted-return-tempts-clerk | haunted-toaster-return-pitch |
| bruh-dot-014-014 | accepted | technology | pedometer-counts-wrong-thing | broken-pedometer-surprise-counter |
| bruh-dot-014-015 | accepted (revised) | group-chaos | moving-welcome-sign-inward | dinner-welcome-sign-protective-move |
| bruh-dot-014-016 | accepted | work-life | down-only-ladder-disobedience | warehouse-ladder-up-heckle |
| bruh-dot-014-017 | accepted | social-flirting | slow-dance-automatic-door-interrupts | slow-dance-door-audio |
| bruh-dot-014-018 | accepted | group-chaos | unpopular-party-plusone-bribe | bad-party-friend-incentive |
| bruh-dot-014-019 | accepted | technology | curtains-demand-flattery | curtains-view-begrudging-praise |
| bruh-dot-014-020 | accepted | ordinary-life | cinema-snack-hide-not-bag | moviegoer-food-stash-reveal |
| bruh-dot-014-021 | accepted | competition | before-photo-self-sufficient-entry | before-after-missing-photo-defense |
| bruh-dot-014-022 | accepted | creative-chaos | swim-technique-summons-teacher | unusual-swimming-teacher-explanation |
| bruh-dot-014-023 | accepted | competition | borrowed-game-amended-piece | missing-game-piece-claimed-equivalent |
| bruh-dot-014-024 | accepted | absurd-hypotheticals | fish-steals-hat-over-bait | fishing-sunhat-pursuit-shout |
| bruh-dot-014-025 | accepted | friend-roasts | literal-task-avoidance-list-rewrite | wrong-chores-finished-new-last-task |

### `content/bruh-wtf-dot-015.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-015-001 | accepted | ordinary-life | unnecessary-second-hammock-defense | tiny-balcony-two-hammocks |
| bruh-dot-015-002 | accepted | group-chaos | verb-free-emergency-instructions | group-waits-for-verbless-directions |
| bruh-dot-015-003 | accepted | mystery | edible-evidence-fork-response | court-evidence-fork-granted |
| bruh-dot-015-004 | accepted | ordinary-life | luggage-tag-unwanted-alias | hotel-suitcase-tag-new-identity |
| bruh-dot-015-005 | accepted (revised) | group-chaos | garage-hairdryer-unexpected-prep | garage-hairdryer-one-command |
| bruh-dot-015-006 | accepted (revised) | money | flowers-recoil-vase-sales-spin | vase-flowers-lean-away-from-friend |
| bruh-dot-015-007 | accepted | fantasy-roles | town-crier-tiny-chalkboard | voiceless-crier-six-word-news |
| bruh-dot-015-008 | accepted | competition | applause-meter-false-warmup | meter-trigger-claimed-act |
| bruh-dot-015-009 | accepted | technology | screen-share-file-derails-meeting | visible-file-name-cancels-agenda |
| bruh-dot-015-010 | accepted | mystery | library-card-outs-past-borrower | borrower-clue-unwanted |
| bruh-dot-015-011 | accepted | ordinary-life | tap-water-tasting-roast | fancy-bottle-tap-water-note |
| bruh-dot-015-012 | accepted | ordinary-life | shareable-plate-solo-diner-cover | solo-diner-share-plate-explanation |
| bruh-dot-015-013 | accepted | creative-chaos | replacement-pain-exclamation | toe-stub-toddler-safe-new-word |
| bruh-dot-015-014 | accepted | creative-chaos | power-cut-lamp-pose-excuse | tabletop-lamp-mimic-holds-pose |
| bruh-dot-015-015 | accepted | group-chaos | attic-inheritance-veto-throw | loft-find-thrown-back |
| bruh-dot-015-016 | accepted | mystery | borrowed-keys-used-without-door | thankyou-key-nondoor-use |
| bruh-dot-015-017 | accepted | ordinary-life | roll-call-nonword-passes | attendance-noise-passes-for-present |
| bruh-dot-015-018 | accepted | money | premium-stool-table-upsell | stool-on-table-paid-seat-perk |
| bruh-dot-015-019 | accepted | confessions | house-tour-one-door-dodge | renovation-house-tour-cover |
| bruh-dot-015-020 | accepted | pop-culture | karaoke-scores-silence | highest-karaoke-score-silent-track |
| bruh-dot-015-021 | accepted | friend-roasts | frame-only-buying-praise-dodge | frame-buyer-artist-review |
| bruh-dot-015-022 | accepted | fictional-worlds | elevator-unnumbered-floor-request | non-numbered-floor-label |
| bruh-dot-015-023 | accepted | ordinary-life | self-inflicted-food-error-review | pepper-sugar-review-in-denial |
| bruh-dot-015-024 | accepted (revised) | money | raincoat-nonrain-waterproof-claim | raincoat-single-improbable-resistance |
| bruh-dot-015-025 | accepted | mystery | contested-chair-hidden-instruction | chair-ownership-underseat-command |

### `content/bruh-wtf-dot-016.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-016-001 | accepted | ordinary-life | laundry-pocket-find-forces-policy | communal-wash-pocket-discovery-notice |
| bruh-dot-016-002 | accepted | pop-culture | wrong-radio-matches-movie-subtitles | drivein-station-subtitle-coincidence |
| bruh-dot-016-003 | accepted | group-chaos | domino-silence-loophole | waiting-domino-run-no-speaking-sign |
| bruh-dot-016-004 | accepted | ordinary-life | empty-plate-trust-dish | menu-trust-me-empty-service |
| bruh-dot-016-005 | accepted | creative-chaos | photographer-cupboard-angle-defense | good-side-cupboard-photo |
| bruh-dot-016-006 | accepted | pop-culture | missing-duet-vocal-self-argument | duet-one-mic-solo-argument |
| bruh-dot-016-007 | accepted | money | yard-sale-demo-paid-to-stop | yard-sale-stop-demo-payment |
| bruh-dot-016-008 | accepted | fantasy-roles | ghost-tenant-voluntary-exit | ghost-moves-ordinary-grievance |
| bruh-dot-016-009 | accepted | group-chaos | introvert-excuse-invites-help | dinner-escape-text-backfires |
| bruh-dot-016-010 | accepted | money | toll-booth-glovebox-barter | toll-noncash-glovebox-receipt |
| bruh-dot-016-011 | accepted | work-life | meeting-organizer-guest-loophole | own-meeting-guest-fine-print |
| bruh-dot-016-012 | accepted | social-flirting | permanent-apology-bouquet-care | nonwilting-bouquet-care-card |
| bruh-dot-016-013 | accepted | social-flirting | bird-yes-test-asks-nosy-question | drivein-bird-peck-question |
| bruh-dot-016-014 | accepted | friend-roasts | age-label-specific-friend-exclusion | jigsaw-label-friend-excluded |
| bruh-dot-016-015 | accepted | competition | prop-hidden-emergency-act-change | audition-act-replaced-after-hide |
| bruh-dot-016-016 | accepted | technology | restaurant-booking-wrong-year | years-off-table-booking-reminder |
| bruh-dot-016-017 | accepted | creative-chaos | wedding-phrase-wrong-setting | not-wedding-interruption-reveals-setting |
| bruh-dot-016-018 | accepted | group-chaos | red-carpet-guest-object | red-carpet-wheel-in-named-guest |
| bruh-dot-016-019 | accepted | ordinary-life | borrowed-office-tool-wrong-use | stapler-thanks-for-nonstapling |
| bruh-dot-016-020 | accepted | fantasy-roles | villain-mirror-proves-qualification | villain-only-mirror-line |
| bruh-dot-016-021 | accepted | friend-roasts | bluff-by-uncharacteristic-text | typing-recognition-claim-counterexample |
| bruh-dot-016-022 | accepted | group-chaos | signpost-wins-night-argument | lost-hikers-signpost-comeback |
| bruh-dot-016-023 | accepted | technology | restaurant-beeper-cross-venue | wrong-venue-table-buzzer-line |
| bruh-dot-016-024 | accepted | money | boat-trip-all-inclusive-exception | captain-discloses-only-boat-fee |
| bruh-dot-016-025 | accepted | creative-chaos | bird-reviews-human-natural-pose | garden-photo-bird-review-natural |

### `content/bruh-wtf-dot-017.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-017-001 | accepted | ordinary-life | pepper-grinder-stop-word-block | waiter-endless-pepper-interrupted |
| bruh-dot-017-002 | accepted | friend-roasts | borrowed-bike-bell-revenge | bike-bell-voice-replacement |
| bruh-dot-017-003 | accepted | mystery | future-book-overdue-on-purpose | not-yet-written-library-book-title |
| bruh-dot-017-004 | accepted | ordinary-life | supermarket-stunt-double-offer | stunt-double-for-shopping-task |
| bruh-dot-017-005 | accepted | creative-chaos | train-coffee-call-ahead-chant | no-coffee-train-station-chant |
| bruh-dot-017-006 | accepted | mystery | take-one-sign-reverse-visitor | take-one-bowl-neighbor-addition |
| bruh-dot-017-007 | accepted | social-flirting | impromptu-lift-bouquet-flirt | elevator-helper-accidental-flowers |
| bruh-dot-017-008 | accepted | work-life | dog-training-reward-in-interview | interview-eye-contact-reward |
| bruh-dot-017-009 | accepted | group-chaos | summer-clothed-sled-start-chant | sled-three-friends-out-of-season |
| bruh-dot-017-010 | accepted | ordinary-life | wet-sock-preference-defense | one-sock-keep-wet-justification |
| bruh-dot-017-011 | accepted | technology | speed-camera-too-slow-appeal | slow-driving-camera-fine |
| bruh-dot-017-012 | accepted | competition | empty-tray-bet-loophole | spilling-bet-glasses-not-carried |
| bruh-dot-017-013 | accepted | group-chaos | toy-repair-new-unexpected-function | windup-toy-uses-oven-mitts |
| bruh-dot-017-014 | accepted | competition | contest-next-of-kin-nonperson | cake-contest-next-of-kin |
| bruh-dot-017-015 | accepted (revised) | fantasy-roles | snowglobe-resident-evicts-owner | snowglobe-interior-eviction-note |
| bruh-dot-017-016 | accepted (revised) | technology | wifi-oral-clue-without-characters | password-given-via-indirect-clue |
| bruh-dot-017-017 | accepted | mystery | statue-hat-misidentified-as-diner | restaurant-calls-about-statue-hat |
| bruh-dot-017-018 | accepted | money | auctioneer-keeps-mug-from-description | mug-sale-description-converts-auctioneer |
| bruh-dot-017-019 | accepted | ordinary-life | inverted-wind-chime-proof | windchime-rings-in-still-air |
| bruh-dot-017-020 | accepted (revised) | social-flirting | karaoke-queue-date-double-entry | blind-date-two-song-queue |
| bruh-dot-017-021 | accepted | creative-chaos | empty-room-tour-real-reaction | empty-room-one-tour-stop |
| bruh-dot-017-022 | accepted | survival-missions | unlocked-photo-booth-trap | photo-booth-overlooked-instruction |
| bruh-dot-017-023 | accepted | ordinary-life | sandcastle-builder-msg-to-sea | sandcastle-back-in-five-unless |
| bruh-dot-017-024 | accepted | money | jeweler-unrelated-free-repair | free-jeweler-repair-nonjewelry |
| bruh-dot-017-025 | accepted | friend-roasts | premature-acceptance-tactful-reversal | blind-deal-retraction-without-no |

### `content/bruh-wtf-dot-018.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-018-001 | accepted | technology | jukebox-word-buys-elevator-music | coinless-jukebox-elevator-trigger |
| bruh-dot-018-002 | accepted | friend-roasts | friend-cutout-gift-care-command | cardboard-friend-box-instruction |
| bruh-dot-018-003 | accepted | mystery | footprints-generated-by-thing | circular-nonhuman-print-source |
| bruh-dot-018-004 | accepted (revised) | fantasy-roles | lie-locks-sword-false-praise | royal-dinner-praise-sheath-lock |
| bruh-dot-018-005 | accepted | ordinary-life | memorized-recipe-no-measurement | chef-recipe-ingredient-never-measured |
| bruh-dot-018-006 | accepted | money | receipt-bag-one-worth-framing | gift-receipt-personal-dedication |
| bruh-dot-018-007 | accepted | pop-culture | theater-seat-demands-movie-praise | one-kind-word-movie-seat |
| bruh-dot-018-008 | accepted | work-life | wrong-name-speaker-commitment | speech-opens-wrong-name-justification |
| bruh-dot-018-009 | accepted | creative-chaos | signature-move-still-frame-gap | screenshot-move-missing-motion |
| bruh-dot-018-010 | accepted | social-flirting | wedding-seatmate-doodle-clue | unnamed-wedding-seatmate-doodle |
| bruh-dot-018-011 | accepted | fictional-worlds | echo-suppresses-one-secret-word | empty-room-secret-unrepeated-word |
| bruh-dot-018-012 | accepted (revised) | creative-chaos | leaf-stands-coffee-figure | upright-coffee-leaf-photo-shape |
| bruh-dot-018-013 | accepted | technology | game-privately-renames-easy-mode | repeat-easy-player-new-mode |
| bruh-dot-018-014 | accepted (revised) | competition | ride-decided-by-paper-boat | paperboat-contest-ride-feature |
| bruh-dot-018-015 | accepted | ordinary-life | move-box-unpack-first-nonessential | moving-first-box-unexpected-priority |
| bruh-dot-018-016 | accepted | group-chaos | dragon-caption-deflates-menace | painted-dragon-nonthreatening-caption |
| bruh-dot-018-017 | accepted | creative-chaos | made-up-word-unexpectedly-useful | bus-stop-invented-word-meaning |
| bruh-dot-018-018 | accepted | friend-roasts | thanks-reframed-as-borrower-warning | promised-thanks-warns-next-borrower |
| bruh-dot-018-019 | accepted | money | single-grape-bag-rationalization | one-grape-needs-bag |
| bruh-dot-018-020 | accepted | confessions | nice-save-nonsport-panic | anonymous-nice-save-unwanted-witness |
| bruh-dot-018-021 | accepted (revised) | mystery | half-door-shoes-odd-context | elevator-half-open-shoes-line |
| bruh-dot-018-022 | accepted | group-chaos | spare-key-knowledge-slip | extra-key-slip-excuse |
| bruh-dot-018-023 | accepted | friend-roasts | star-name-personality-disguise | star-catalog-friend-personal-reference |
| bruh-dot-018-024 | accepted | competition | sideways-skiing-praise-in-other-setting | ski-lesson-sideways-conditional-advice |
| bruh-dot-018-025 | accepted | mystery | thermos-steam-divination-wrong-target | thermos-steam-nonfuture-vision |

### `content/bruh-wtf-dot-019.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-019-001 | accepted | ordinary-life | piano-bench-accidental-guest-intro | sit-anywhere-piano-announcement |
| bruh-dot-019-002 | accepted | social-flirting | first-date-menu-bill-role-confusion | kids-menu-date-footing-bill |
| bruh-dot-019-003 | accepted | creative-chaos | yoga-focus-friend-portrait | yoga-wall-photo-next-pose |
| bruh-dot-019-004 | accepted | money | short-curtain-private-room-review | hotel-towel-sized-privacy |
| bruh-dot-019-005 | accepted | pop-culture | booing-before-speech-escalation | festival-speaker-doubles-down-after-boo |
| bruh-dot-019-006 | accepted | pop-culture | personal-bad-news-public-intermission | cinema-intermission-personal-announcement |
| bruh-dot-019-007 | accepted | ordinary-life | wine-cork-awaited-recovery | pocketed-wine-cork-delight |
| bruh-dot-019-008 | accepted | fantasy-roles | horse-double-park-medieval-appeal | guard-tickets-horse-owner-response |
| bruh-dot-019-009 | accepted | group-chaos | barbecue-food-official-stamp | stamp-applied-to-grilled-food |
| bruh-dot-019-010 | accepted (revised) | money | box-outvalues-item-reverse-sale | pawn-box-worth-more-than-item |
| bruh-dot-019-011 | accepted | money | deposit-excludes-ceiling-surprise | tenants-ceiling-damage-deduction |
| bruh-dot-019-012 | accepted | work-life | ironing-board-seminar-improv | seminar-ironing-board-worked-into-demo |
| bruh-dot-019-013 | accepted | competition | horse-pep-talk-rider-quitting | race-pep-talk-with-resignation |
| bruh-dot-019-014 | accepted | absurd-hypotheticals | magic-glasses-show-incompetence | magician-glasses-skill-deficits-visible |
| bruh-dot-019-015 | accepted | creative-chaos | fishing-by-written-invitation | bait-replaced-by-fish-invite |
| bruh-dot-019-016 | accepted | social-flirting | wedding-ring-care-disclaimer | ring-dishwasher-ban-jeweler |
| bruh-dot-019-017 | accepted (revised) | pop-culture | suspicious-stage-door-authorization | denied-stage-door-password-improv |
| bruh-dot-019-018 | accepted | group-chaos | bike-bell-attached-to-person | bike-bell-person-explanation |
| bruh-dot-019-019 | accepted | ordinary-life | hat-sold-for-soup-survival | formal-hat-soup-feature-pitch |
| bruh-dot-019-020 | accepted | mystery | cart-item-blocks-prophecy | fortune-teller-refuses-over-cart-item |
| bruh-dot-019-021 | accepted | friend-roasts | literal-repair-wrong-direction | fixed-sink-pointed-at-entry |
| bruh-dot-019-022 | accepted | ordinary-life | souvenir-shirt-one-word-wrong | holiday-shirt-unwearable-misprint |
| bruh-dot-019-023 | accepted | creative-chaos | parade-place-given-to-spectator | kid-in-parade-spot-handoff |
| bruh-dot-019-024 | accepted | technology | alarm-clock-quits-with-notice | job-resignation-alarm-clock-review |
| bruh-dot-019-025 | accepted | competition | handler-outruns-show-dog-dispute | dog-show-handler-first-ruling |

### `content/bruh-wtf-dot-020.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-020-001 | accepted | friend-roasts | parking-spot-trolley-protest | trolley-occupies-friend-parking-space |
| bruh-dot-020-002 | accepted (revised) | technology | future-slow-cooker-preempts-emergency | slow-cooker-seven-minutes-ahead-event |
| bruh-dot-020-003 | accepted (revised) | pop-culture | cinema-snack-ban-red-carpet-appeal | red-carpet-confuses-usher |
| bruh-dot-020-004 | accepted | fantasy-roles | loot-bundled-with-annoying-item | dragon-treasure-includes-unwanted-item |
| bruh-dot-020-005 | accepted | ordinary-life | leather-shoe-opinions | shoe-complains-at-first-fitting |
| bruh-dot-020-006 | accepted | group-chaos | ice-cream-stand-forks-announce-twist | fork-distribution-cone-stand-reason |
| bruh-dot-020-007 | accepted | social-flirting | crystal-ball-date-caption-undercuts | future-date-vision-caption |
| bruh-dot-020-008 | accepted (revised) | creative-chaos | indoor-traffic-report-without-cars | no-doors-traffic-jam-broadcast |
| bruh-dot-020-009 | accepted (revised) | friend-roasts | restaurant-name-drop-awkward-proof | bad-restaurant-owner-waves |
| bruh-dot-020-010 | accepted | money | manual-costs-more-than-product | premium-manual-first-line |
| bruh-dot-020-011 | accepted | competition | bowling-ball-illicit-advantage | lucky-ball-banned-unique-feature |
| bruh-dot-020-012 | accepted | work-life | toy-mic-unfiltered-office-voice | kid-work-voice-unspoken-line |
| bruh-dot-020-013 | accepted | ordinary-life | squirrel-prefers-human-not-nut | park-ranger-squirrel-choice |
| bruh-dot-020-014 | accepted | group-chaos | banner-hidden-from-mayor | parade-mayor-banner-censorship |
| bruh-dot-020-015 | accepted | friend-roasts | sore-loser-name-erasure | game-loss-erases-friend-name |
| bruh-dot-020-016 | accepted | ordinary-life | last-clean-mug-sworn-loyalty | sole-clean-mug-oath |
| bruh-dot-020-017 | accepted | mystery | barber-unties-instead-of-trimming | haircut-little-off-untied-object |
| bruh-dot-020-018 | accepted | competition | race-secret-shouted-and-copied | three-legged-plan-becomes-public |
| bruh-dot-020-019 | accepted | pop-culture | mirror-previews-outfit-costume-demand | tomorrow-costume-preview-feedback |
| bruh-dot-020-020 | accepted (revised) | competition | honk-contest-indirect-detour | silent-traffic-rival-detour |
| bruh-dot-020-021 | accepted | confessions | confidence-checked-as-baggage | exam-door-confidence-note |
| bruh-dot-020-022 | accepted | group-chaos | housewarming-mistaken-for-heating | housewarming-winter-installation |
| bruh-dot-020-023 | accepted | mystery | fountain-key-implied-room-problem | hotel-fountain-key-engraving |
| bruh-dot-020-024 | accepted | ordinary-life | toothpaste-muffled-kettle-defense | bathroom-kettle-explained-mouth-full |
| bruh-dot-020-025 | accepted | creative-chaos | blanket-fort-exile-entrance | blanket-fort-demoted-door-sign |

### `content/bruh-wtf-dot-021.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-021-001 | accepted | technology | sign-touch-triggers-thermostat-system | touch-sign-instead-thermostat |
| bruh-dot-021-002 | accepted | ordinary-life | queue-number-clears-room | bakery-number-93-panic |
| bruh-dot-021-003 | accepted | pop-culture | stadium-camera-romanticizes-seat-row | seat-fight-reunion-caption |
| bruh-dot-021-004 | accepted | pop-culture | choir-censors-single-chorus-word | choir-word-veto-solo-chorus |
| bruh-dot-021-005 | accepted | ordinary-life | accidental-bad-manners-role-model | window-spaghetti-technique-demo |
| bruh-dot-021-006 | accepted | group-chaos | barbecue-becomes-restricted-event | family-bbq-vip-area |
| bruh-dot-021-007 | accepted | social-flirting | ride-rescue-refused-nonfear | ferris-wheel-rescue-delay |
| bruh-dot-021-008 | accepted | confessions | lie-flavor-menu-listing | biggest-lie-mixed-drink-name |
| bruh-dot-021-009 | accepted (revised) | pop-culture | silent-drum-asked-to-play-quiet | band-rebukes-silent-drummer |
| bruh-dot-021-010 | accepted | technology | playground-acts-like-phone-setup | playground-slide-phone-wizard |
| bruh-dot-021-011 | accepted | friend-roasts | icing-apology-no-sorry-room | apology-cake-word-omission |
| bruh-dot-021-012 | accepted | money | thieving-pelican-bar-tab | pelican-tab-item-besides-fish |
| bruh-dot-021-013 | accepted | competition | parade-reverse-earns-points | float-reverse-scorecard |
| bruh-dot-021-014 | accepted | social-flirting | date-prep-message-escalation | running-clothes-date-second-text |
| bruh-dot-021-015 | accepted | work-life | manual-handwritten-surrender-step | repair-guide-owner-gives-up |
| bruh-dot-021-016 | accepted | group-chaos | catwalk-reveals-hidden-sleeve-form | fashion-detachable-sleeves-twist |
| bruh-dot-021-017 | accepted | fantasy-roles | empty-moat-still-needs-guard | moat-guard-transfer-official-reason |
| bruh-dot-021-018 | accepted | money | photographer-only-smile-refund | paid-photo-smile-refund-refusal |
| bruh-dot-021-019 | accepted | friend-roasts | bedtime-book-inserts-friend | storybook-friend-drawn-caption |
| bruh-dot-021-020 | accepted | mystery | neighbor-name-trigger-flashing-lamp | neighbor-repeat-name-light-text |
| bruh-dot-021-021 | accepted | competition | nondessert-box-cake-contest | cake-judge-rules-on-not-cake |
| bruh-dot-021-022 | accepted (revised) | ordinary-life | pet-rock-dinner-seating-explanation | rock-separated-from-other-pets |
| bruh-dot-021-023 | accepted | fictional-worlds | blanket-leaves-sleeping-owner | blanket-terminates-bed-duty |
| bruh-dot-021-024 | accepted | fantasy-roles | time-limited-wing-fitting-request | wing-trial-last-second-request |
| bruh-dot-021-025 | accepted | ordinary-life | station-train-missed-without-moving | train-missed-still-at-platform |

### `content/bruh-wtf-dot-022.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-022-001 | accepted | ordinary-life | dog-signature-on-school-slip | dog-signed-permission-slip-comment |
| bruh-dot-022-002 | accepted | social-flirting | date-high-five-somber-apology | server-high-five-apology |
| bruh-dot-022-003 | accepted | group-chaos | surprise-middle-bunk-changes-bedtime | third-bunk-new-house-rule |
| bruh-dot-022-004 | accepted (revised) | creative-chaos | no-boats-classification-loophole | lake-boat-modded-to-qualify |
| bruh-dot-022-005 | accepted | survival-missions | night-camp-squirrel-offers-peg | tent-peg-squirrel-assist |
| bruh-dot-022-006 | accepted | mystery | toddler-possibly-eats-evidence | toddler-cross-exam-ate-evidence |
| bruh-dot-022-007 | accepted | group-chaos | coffin-unscary-occupation | haunted-house-coffin-normal-activity |
| bruh-dot-022-008 | accepted | friend-roasts | class-pet-reunion-identity-bluff | reunion-friend-passes-as-class-pet |
| bruh-dot-022-009 | accepted | ordinary-life | shopkeeper-surprise-exit | chocolatier-leaves-after-surprise-request |
| bruh-dot-022-010 | accepted | technology | boredom-activated-reverse-watch | repaired-watch-backtracks-boredom |
| bruh-dot-022-011 | accepted | competition | tug-rope-ribbon-stops-contest | ribbon-ends-tug-of-war |
| bruh-dot-022-012 | accepted | ordinary-life | adoption-form-pet-selects-word | rescue-pet-steps-on-one-word |
| bruh-dot-022-013 | accepted | fantasy-roles | brunch-entry-ghost-potluck | ghost-bargains-for-brunch-seat |
| bruh-dot-022-014 | accepted | creative-chaos | hotel-towel-trick-gets-stopped | towel-stunt-warning-line |
| bruh-dot-022-015 | accepted | fictional-worlds | shell-broadcasts-reply-to-secret | whisper-shell-loud-response |
| bruh-dot-022-016 | accepted | work-life | office-picnic-nametag-duty | wrong-name-tag-unwanted-request |
| bruh-dot-022-017 | accepted | mystery | blindfold-donut-flag-message | single-flag-in-identical-donuts |
| bruh-dot-022-018 | accepted | social-flirting | matched-by-bizarre-shared-possession | date-same-object-clue |
| bruh-dot-022-019 | accepted | pop-culture | unplugged-mic-unexpectedly-audible | wedding-fake-soundcheck-line |
| bruh-dot-022-020 | accepted | survival-missions | raccoon-organizes-camp-not-theft | camp-shoes-rearranged-complaint |
| bruh-dot-022-021 | accepted | social-flirting | water-erases-romance-into-deal | smeared-letter-business-fragment |
| bruh-dot-022-022 | accepted | creative-chaos | gingerbread-house-real-window-listing | cookie-house-estate-listing-sign |
| bruh-dot-022-023 | accepted | friend-roasts | friend-bids-farewell-to-fringe | haircut-fringe-reassurance |
| bruh-dot-022-024 | accepted | group-chaos | flowers-with-powered-vase-timer | battery-vase-timed-bouquet |
| bruh-dot-022-025 | accepted (revised) | pop-culture | one-final-photo-erases-others | last-festival-image-earlier-all-deleted |

### `content/bruh-wtf-dot-023.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-023-001 | accepted | ordinary-life | wrong-queue-final-admission | velvet-rope-wrong-queue-welcome |
| bruh-dot-023-002 | accepted | pop-culture | dramatic-friend-clapperboard-roast | clapperboard-titles-friend-scene |
| bruh-dot-023-003 | accepted | work-life | view-question-only-reflection | window-washer-interview-reflection |
| bruh-dot-023-004 | accepted | creative-chaos | pool-denied-accidental-punch-fill | inflatable-pool-misses-spill |
| bruh-dot-023-005 | accepted (revised) | ordinary-life | tour-bus-home-detour-ticket | sightseeing-bus-returns-friend-home |
| bruh-dot-023-006 | accepted | competition | race-bottle-postwin-instruction | winning-only-water-bottle-note |
| bruh-dot-023-007 | accepted | pop-culture | planetarium-projects-errand-list | personal-todo-list-as-stars |
| bruh-dot-023-008 | accepted | group-chaos | duck-supplements-jukebox-track | rubber-duck-fake-song-intro |
| bruh-dot-023-009 | accepted | social-flirting | tailor-pockets-named-friend | dress-secret-pocket-friend-purpose |
| bruh-dot-023-010 | accepted | mystery | statue-guide-overheard-reversion-button | guide-caught-near-statue-switch |
| bruh-dot-023-011 | accepted | creative-chaos | lifeguard-stops-nondangerous-crowd | lifeguard-controls-attention |
| bruh-dot-023-012 | accepted | fictional-worlds | tiny-train-conductor-reacts-to-prop | model-train-derailment-prevented-by-tiny-driver |
| bruh-dot-023-013 | accepted | creative-chaos | sneeze-treated-as-spoken-word | poetry-sneeze-encore-line |
| bruh-dot-023-014 | accepted | group-chaos | wrong-gate-release | back-gate-wrong-thing-escapes |
| bruh-dot-023-015 | accepted (revised) | competition | empty-pie-single-word-bait | no-filling-word-on-crust |
| bruh-dot-023-016 | accepted | social-flirting | accidental-extra-spoon-invite | one-soup-two-spoons-date-text |
| bruh-dot-023-017 | accepted | competition | raffle-consolation-manual-twist | consolation-prize-unused-odd-step |
| bruh-dot-023-018 | accepted | ordinary-life | hotel-lever-rough-use-emergency | hotel-try-gently-emergency-call |
| bruh-dot-023-019 | accepted | friend-roasts | emergency-contact-doodle-defense | emergency-contact-nonhuman-sketch |
| bruh-dot-023-020 | accepted | ordinary-life | cup-lid-autograph-exchange | coffee-two-lids-signature-trade |
| bruh-dot-023-021 | accepted | ordinary-life | ferry-horn-personal-occasion | second-horn-for-individual-message |
| bruh-dot-023-022 | accepted | fictional-worlds | alphabet-soup-deliberate-error | soup-letters-bait-spelling-fix |
| bruh-dot-023-023 | accepted | pop-culture | friend-theme-tune-spoken-intro | elevator-hummed-theme-opener |
| bruh-dot-023-024 | accepted | friend-roasts | shoe-note-help-gone-wrong | morning-routine-help-shoe-disclaimer |
| bruh-dot-023-025 | accepted | competition | scarf-outraces-skater | ice-rink-scarf-finish-call |

### `content/bruh-wtf-dot-024.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-024-001 | accepted | ordinary-life | coat-check-recruits-guest | party-apron-for-coat-swap |
| bruh-dot-024-002 | accepted | pop-culture | short-speech-beats-long-toast | three-word-wedding-speech-applause |
| bruh-dot-024-003 | accepted | friend-roasts | shared-trophy-weekend-custody | duo-trophy-custody-footnote |
| bruh-dot-024-004 | accepted | ordinary-life | three-knocks-exceptional-favor | changing-room-three-knocks-request |
| bruh-dot-024-005 | accepted | fictional-worlds | future-friend-inside-watch-box | watch-box-older-friend-urgent-line |
| bruh-dot-024-006 | accepted | absurd-hypotheticals | spoken-word-breaks-bowl | pottery-bowl-verbal-trigger |
| bruh-dot-024-007 | accepted | technology | motion-sensor-grades-human | museum-motion-test-bad-example |
| bruh-dot-024-008 | accepted | group-chaos | clock-change-duplicates-meal | third-breakfast-calendar-reminder |
| bruh-dot-024-009 | accepted | group-chaos | pinata-bucket-defensive-dialogue | pinata-first-swing-bucket-line |
| bruh-dot-024-010 | accepted | work-life | food-alias-mistaken-for-work-project | pickup-name-office-project |
| bruh-dot-024-011 | accepted | ordinary-life | tasting-flight-implied-transformation | before-after-drink-flight |
| bruh-dot-024-012 | accepted | ordinary-life | nonfood-order-becomes-room-demand | restaurant-room-copies-extra-request |
| bruh-dot-024-013 | accepted | pop-culture | shopping-receipt-read-as-match-data | cricket-scorecard-grocery-receipt |
| bruh-dot-024-014 | accepted | pop-culture | plumber-note-becomes-drama-script | actor-reads-plumber-note |
| bruh-dot-024-015 | accepted | creative-chaos | dinner-mailed-back-indoors | rejected-dinner-house-postmark |
| bruh-dot-024-016 | accepted | technology | remote-worsens-chosen-target | make-worse-remote-first-target |
| bruh-dot-024-017 | accepted | money | buffet-fine-print-last-item | all-you-can-eat-unexpected-finish |
| bruh-dot-024-018 | accepted | social-flirting | copycat-date-verbal-test | date-mirroring-test-sentence |
| bruh-dot-024-019 | accepted | friend-roasts | crooked-furniture-political-defense | bookshelf-crooked-point |
| bruh-dot-024-020 | accepted | ordinary-life | dog-event-guest-not-allowed | dog-parade-unwelcome-plus-one |
| bruh-dot-024-021 | accepted | social-flirting | chair-lever-changes-mood | cafe-seat-tone-lever |
| bruh-dot-024-022 | accepted | work-life | boss-praises-coat-not-employee | empty-chair-employee-praise |
| bruh-dot-024-023 | accepted | pop-culture | signed-playlist-veto-clause | shared-playlist-one-genre-banned |
| bruh-dot-024-024 | accepted | pop-culture | torch-reveals-stage-secret | prop-torch-exposes-offstage-item |
| bruh-dot-024-025 | accepted (revised) | money | mini-umbrella-does-not-open-value | closed-umbrella-sales-explanation |

### `content/bruh-wtf-dot-025.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-025-001 | accepted | social-flirting | breakup-with-visual-aid | breakup-presentation-backpack-exhibit |
| bruh-dot-025-002 | accepted | work-life | name-badge-to-labelmaker-defiance | employee-label-off-immediately |
| bruh-dot-025-003 | accepted | friend-roasts | disguised-statue-friend-description | museum-statue-blows-cover-seeking-friend |
| bruh-dot-025-004 | accepted | ordinary-life | chef-responds-to-garnish-only-review | food-critic-eats-only-garnish |
| bruh-dot-025-005 | accepted | group-chaos | fog-at-wedding-dinner | wedding-fog-plates-visible |
| bruh-dot-025-006 | accepted (revised) | work-life | background-cleaning-stops-meeting | dustpan-walk-in-interrupts-call |
| bruh-dot-025-007 | accepted | money | shoes-tied-together-resale-description | tied-laces-used-shoes-listing |
| bruh-dot-025-008 | accepted | competition | preemptive-apology-medal | race-medal-warning-back-inscription |
| bruh-dot-025-009 | accepted | group-chaos | picnic-velvet-curtain-portrait | picnic-behind-curtain-first-photo |
| bruh-dot-025-010 | accepted | ordinary-life | walkthrough-carwash-upsell | pedestrian-car-wash-upgrade |
| bruh-dot-025-011 | accepted | social-flirting | mistaken-star-flight-path-flirt | plane-called-star-flirt |
| bruh-dot-025-012 | accepted | competition | correct-quiz-answer-bad-drawing | quiz-drawing-loses-correct-point |
| bruh-dot-025-013 | accepted (revised) | work-life | gym-equipment-never-needs-wiping | no-cleaning-gym-machine |
| bruh-dot-025-014 | accepted | friend-roasts | crown-lift-social-stunt | review-worn-crown-crowded-lift |
| bruh-dot-025-015 | accepted | pop-culture | toast-mic-stomach-translated | stomach-growl-interpreted-on-mic |
| bruh-dot-025-016 | accepted | fantasy-roles | loose-umbrella-follows-home | umbrella-followed-owner-banishing-chant |
| bruh-dot-025-017 | accepted | group-chaos | tea-service-officiated-as-sport | tea-ref-whistle-foul |
| bruh-dot-025-018 | accepted | mystery | echo-preemptively-mocks-effort | stairs-echo-prejudges |
| bruh-dot-025-019 | accepted | ordinary-life | museum-exhibit-drunk-not-fed | curator-straw-sign-response |
| bruh-dot-025-020 | accepted | money | card-terminal-demands-confidence | payment-queue-confidence-affirmation |
| bruh-dot-025-021 | accepted | work-life | magician-removes-employee-photo | staff-photo-disappearance-second-request |
| bruh-dot-025-022 | accepted (revised) | ordinary-life | sofa-display-rule-skirting | display-sofa-under-not-on-excuse |
| bruh-dot-025-023 | accepted | fantasy-roles | magician-rabbit-delayed | rabbit-hat-late-text |
| bruh-dot-025-024 | accepted | fictional-worlds | solo-reflection-leads-applause | hotel-reflections-one-claps |
| bruh-dot-025-025 | accepted | friend-roasts | shirt-frozen-not-dirty | freezer-shirt-laundry-note |

### `content/bruh-wtf-dot-026.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-026-001 | accepted | ordinary-life | puddle-crossing-interrogation | guard-asks-credentials-for-puddle |
| bruh-dot-026-002 | accepted | friend-roasts | photo-used-as-seat-reservation | deck-chair-photo-placeholder-note |
| bruh-dot-026-003 | accepted | work-life | kitchen-sign-calls-out-one-worker | wash-hands-sign-extra-personal-line |
| bruh-dot-026-004 | accepted | social-flirting | wedding-tradition-wrong-object | borrowed-wedding-item-plus-one-wrong |
| bruh-dot-026-005 | accepted | fantasy-roles | jacket-button-doorbell-visitor | mini-button-doorbell-jacket-reply |
| bruh-dot-026-006 | accepted | money | receipt-refused-for-witness | checkout-transaction-needs-witness |
| bruh-dot-026-007 | accepted | creative-chaos | knead-need-homophone-in-class | baking-class-knead-instruction |
| bruh-dot-026-008 | accepted | group-chaos | sidewalk-turns-into-hotel-desk | hotel-bell-walk-welcome |
| bruh-dot-026-009 | accepted | confessions | fake-call-interrupted-by-real-call | bbq-second-serving-fake-call-slip |
| bruh-dot-026-010 | accepted | pop-culture | singing-tap-shoe-undermines-recital | tap-shoe-unwanted-tune |
| bruh-dot-026-011 | accepted | social-flirting | wrong-card-sentiment-repurposed | get-well-first-date-card-pivot |
| bruh-dot-026-012 | accepted | ordinary-life | friendly-food-sign-second-note-threat | lunch-two-notes-warning-pivot |
| bruh-dot-026-013 | accepted | ordinary-life | lace-pottery-wheel-misfit | lace-covered-pottery-equipment-rationale |
| bruh-dot-026-014 | accepted | competition | bullseye-with-no-projectile | darts-empty-throw-evidence |
| bruh-dot-026-015 | accepted (revised) | ordinary-life | moving-crew-mistaken-for-tour | removal-worker-guides-guest |
| bruh-dot-026-016 | accepted | group-chaos | souvenir-coin-imprint-creates-rush | penny-press-surprise-design |
| bruh-dot-026-017 | accepted | fantasy-roles | complaints-become-physical | suggestions-box-complaint-object |
| bruh-dot-026-018 | accepted | survival-missions | shortcut-authorization-adds-stop | approved-shortcut-inserts-destination |
| bruh-dot-026-019 | accepted | work-life | job-weakness-scarf-photo | interview-scarf-as-weakness |
| bruh-dot-026-020 | accepted | survival-missions | one-battery-outage-bid | power-cut-battery-nonlight-pitch |
| bruh-dot-026-021 | accepted | competition | uncompleted-race-last-place-award | last-place-race-did-not-finish |
| bruh-dot-026-022 | accepted | pop-culture | documentary-cats-interview-gag-order | cat-documentary-one-rule |
| bruh-dot-026-023 | accepted (revised) | social-flirting | empty-booth-date-experience | my-treat-empty-booth-offer |
| bruh-dot-026-024 | accepted | competition | private-start-signal-translation | inaudible-race-signal-shout |
| bruh-dot-026-025 | accepted (revised) | group-chaos | floating-chair-replacement-negotiation | balloon-chair-loss-friend-seat-deal |

### `content/bruh-wtf-dot-027.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-027-001 | accepted | friend-roasts | passenger-claims-car-cupholder | drivein-passenger-cupholder-rule |
| bruh-dot-027-002 | accepted | survival-missions | hedge-map-exit-removed-deposit | maze-deposit-no-exit-response |
| bruh-dot-027-003 | accepted | ordinary-life | errand-overprepared-announcement | full-kit-for-mundane-errand |
| bruh-dot-027-004 | accepted | group-chaos | pigeon-defends-commuter-seat | pigeon-bus-seat-rights |
| bruh-dot-027-005 | accepted | group-chaos | laundry-reclassified-as-lost-property | flatmates-laundry-impound-complaint |
| bruh-dot-027-006 | accepted | creative-chaos | cartwheel-prep-handoff-warning | precartwheel-odd-handoff |
| bruh-dot-027-007 | accepted | money | dinner-candle-charged-on-bill | restaurant-candle-separate-cost |
| bruh-dot-027-008 | accepted | mystery | balloon-arrives-attic-invitation | attic-balloon-odd-event-location |
| bruh-dot-027-009 | accepted (revised) | pop-culture | parade-drum-unwilling-finish | drum-in-boot-rhythmic-refrain |
| bruh-dot-027-010 | accepted | group-chaos | gumball-machine-saucer-twist | gumball-dispenses-saucer-oddity |
| bruh-dot-027-011 | accepted | money | trampoline-listing-visually-misleading | trampoline-return-odd-mismatch |
| bruh-dot-027-012 | accepted | friend-roasts | inperson-mute-excuse | silence-setting-pretended-in-real-life |
| bruh-dot-027-013 | accepted | fantasy-roles | inn-rents-dream-checkout-clause | dream-room-checkout-terms |
| bruh-dot-027-014 | accepted | creative-chaos | chair-collapse-accepted-as-act | falls-through-chair-bow-line |
| bruh-dot-027-015 | accepted | group-chaos | tears-treated-as-competition | crying-scored-by-third-friend |
| bruh-dot-027-016 | accepted | social-flirting | slow-dance-gapped-conversation | between-beats-dance-line |
| bruh-dot-027-017 | accepted | fictional-worlds | package-seal-literal-animal | literal-seal-protects-snack |
| bruh-dot-027-018 | accepted | money | nonbuyer-demands-bake-sale-refund | bake-sale-spectator-refund-claim |
| bruh-dot-027-019 | accepted | technology | watch-mistakes-seated-motion-for-stairs | seated-stair-record-correction |
| bruh-dot-027-020 | accepted | mystery | jury-distracted-by-snacks | verdict-omitted-after-snack-thanks |
| bruh-dot-027-021 | accepted | creative-chaos | crow-borrows-alarm-neighborhood-announcement | crow-snoozes-public-statement |
| bruh-dot-027-022 | accepted | ordinary-life | mop-bucket-mistaken-for-guest-fixture | mop-bucket-guest-name-invitation |
| bruh-dot-027-023 | accepted | group-chaos | parcel-sticker-literal-reading | shipping-instruction-out-of-context |
| bruh-dot-027-024 | accepted | competition | debate-ref-uses-yellow-card | debate-yellow-card-defense |
| bruh-dot-027-025 | accepted | creative-chaos | hands-pocket-silent-jump-scare | silent-jump-scare-no-hands |

### `content/bruh-wtf-dot-028.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-028-001 | accepted (revised) | creative-chaos | photo-request-becomes-painting | tourists-hand-camera-holder-paintbrush |
| bruh-dot-028-002 | accepted | ordinary-life | small-flat-no-hallway-sales-spin | absent-hallway-flat-advantage |
| bruh-dot-028-003 | accepted | fantasy-roles | lost-property-duel-instant-surrender | duel-opponent-surrenders-over-lost-item |
| bruh-dot-028-004 | accepted | ordinary-life | dog-raises-salon-chair | salon-chair-animal-height-heckle |
| bruh-dot-028-005 | accepted | work-life | recorder-squeaks-on-corporate-word | teamwork-word-substitute |
| bruh-dot-028-006 | accepted | friend-roasts | farewell-half-sandwich-card | station-sandwich-parting-sentiment |
| bruh-dot-028-007 | accepted | ordinary-life | onion-piping-bag-dessert | class-onion-dessert-title |
| bruh-dot-028-008 | accepted | ordinary-life | seat-saving-chair-taken-literally | chair-removed-owner-wants-seat-saved |
| bruh-dot-028-009 | accepted | group-chaos | ferry-selfie-one-background-veto | ferry-background-evidence-scrub |
| bruh-dot-028-010 | accepted | social-flirting | love-letter-inside-cake-instructions | cake-return-address-letter-line |
| bruh-dot-028-011 | accepted (revised) | technology | help-button-food-mumble-footnote | help-button-added-instruction |
| bruh-dot-028-012 | accepted | competition | autograph-misreads-signature-play | sports-signature-play-literal-sign |
| bruh-dot-028-013 | accepted | group-chaos | car-start-reseating-distrust | road-trip-backseat-after-key |
| bruh-dot-028-014 | accepted | technology | broken-device-replies-to-clap | clap-demo-device-answer |
| bruh-dot-028-015 | accepted | survival-missions | impressions-pay-for-camp | camp-animal-impression-seven-night-credit |
| bruh-dot-028-016 | accepted | work-life | dip-requires-mathematical-proof | office-potluck-dip-equation-note |
| bruh-dot-028-017 | accepted | mystery | court-quiet-note-too-loud | written-loudness-in-court |
| bruh-dot-028-018 | accepted | pop-culture | bad-musician-discounts-on-purpose | guitar-free-lessons-sung-qualifier |
| bruh-dot-028-019 | accepted | competition | carried-team-backpack-literal-proof | marathon-team-carried-item |
| bruh-dot-028-020 | accepted | mystery | sunset-photo-date-inconsistent | sunset-photo-wrong-day-caption |
| bruh-dot-028-021 | accepted | ordinary-life | family-size-snack-rewrites-roles | snack-induced-sibling-title |
| bruh-dot-028-022 | accepted | fantasy-roles | magic-shoe-swap-return-condition | magician-shoe-trade-warning |
| bruh-dot-028-023 | accepted | group-chaos | single-raindrop-picnic-evacuation | one-drop-triggers-picnic-text |
| bruh-dot-028-024 | accepted | technology | selfcheckout-hotel-checkin-confusion | grocery-receipt-hotel-checkin |
| bruh-dot-028-025 | accepted | fantasy-roles | breakfast-knight-visor-persuasion | helmet-open-breakfast-question |

### `content/bruh-wtf-dot-029.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-029-001 | accepted | confessions | family-photo-candid-second-card | family-photo-candid-file-title |
| bruh-dot-029-002 | accepted | social-flirting | misoccupied-mystery-wedding-seat | wedding-surprise-seat-welcome-card |
| bruh-dot-029-003 | accepted | fantasy-roles | unmovable-pebble-giant-reversal | giant-pebble-movement-stopper |
| bruh-dot-029-004 | accepted | friend-roasts | casual-party-mini-podium | casual-gathering-podium-opening |
| bruh-dot-029-005 | accepted | mystery | antique-keys-not-multiple | antique-store-free-keys-whisper-warning |
| bruh-dot-029-006 | accepted | pop-culture | game-show-prize-contains-outsider | prize-car-unplanned-occupant |
| bruh-dot-029-007 | accepted | competition | unfolded-plane-inflight-fold | paper-plane-race-aerial-fold |
| bruh-dot-029-008 | accepted (revised) | group-chaos | washing-machine-morse-code | washer-answers-spoon-taps |
| bruh-dot-029-009 | accepted | friend-roasts | remote-taped-fridge-as-decoration | taped-remote-plaque-as-cover |
| bruh-dot-029-010 | accepted | fantasy-roles | treasure-map-recipe-double-purpose | recipe-map-first-direction |
| bruh-dot-029-011 | accepted | ordinary-life | bus-etiquette-live-snorer-question | snoring-passenger-etiquette-consult |
| bruh-dot-029-012 | accepted | friend-roasts | empty-washing-line-photo-storied | empty-clothesline-friend-caption |
| bruh-dot-029-013 | accepted | technology | apartment-password-is-tenant-complaint | flat-door-code-complaint |
| bruh-dot-029-014 | accepted | fictional-worlds | plant-pot-self-labels-seed | seed-chalkboard-name-appears |
| bruh-dot-029-015 | accepted (revised) | competition | pancake-race-empty-pan-cover | race-continues-without-pancake |
| bruh-dot-029-016 | accepted (revised) | social-flirting | romantic-letter-to-someones-lunch | lunch-love-letter-convinces-owner |
| bruh-dot-029-017 | accepted | group-chaos | coaster-hat-toast-contagion | dinner-guests-copy-coaster |
| bruh-dot-029-018 | accepted | mystery | book-pointer-refers-to-real-window | book-arrow-window-footnote |
| bruh-dot-029-019 | accepted | money | dollhouse-shown-as-real-estate | mansion-property-tour-tiny-scale |
| bruh-dot-029-020 | accepted | creative-chaos | balloon-pops-at-specific-praise | fair-balloon-compliment-burst |
| bruh-dot-029-021 | accepted (revised) | competition | sideline-repurposing-spreads | sports-sideline-unorthodox-use-defense |
| bruh-dot-029-022 | accepted | friend-roasts | coat-identification-over-wearer | mistaken-raincoat-cinema-question |
| bruh-dot-029-023 | accepted | social-flirting | vows-open-to-live-edits | wedding-vow-revision-on-chalkboard |
| bruh-dot-029-024 | accepted | group-chaos | repair-third-person-claims-credit | toolkit-repair-bow-fake-role |
| bruh-dot-029-025 | accepted | ordinary-life | helpline-transfers-to-play-tea-party | long-hold-child-tea-party-greeting |

### `content/bruh-wtf-dot-030.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-030-001 | accepted (revised) | social-flirting | empty-frame-turned-compliment | date-empty-frame-kind-plaque |
| bruh-dot-030-002 | accepted | ordinary-life | train-gap-warns-commuter | mind-gap-speaks-to-passenger |
| bruh-dot-030-003 | accepted | competition | captain-before-knowing-sport | new-captain-universal-first-command |
| bruh-dot-030-004 | accepted | group-chaos | voice-triggers-relighting-candle | candle-stops-if-speaker-quiet |
| bruh-dot-030-005 | accepted | work-life | desk-lamp-turned-award | award-lamp-inscription-no-power |
| bruh-dot-030-006 | accepted | fantasy-roles | pirate-ship-alley-parking-order | pirate-alley-parking-persuasion |
| bruh-dot-030-007 | accepted (revised) | creative-chaos | wanted-photo-gets-diagram | diagram-arrow-label-bad-for-framing |
| bruh-dot-030-008 | accepted | confessions | two-truths-too-similar | lunch-game-two-near-identical-truths |
| bruh-dot-030-009 | accepted | competition | past-date-snow-bet-appeal | snowfall-wager-backdated-defense |
| bruh-dot-030-010 | accepted | group-chaos | applause-cup-receives-wrong-noise | cup-for-applause-sound-reveal |
| bruh-dot-030-011 | accepted | ordinary-life | waiter-moves-conversation-literally | dinner-conversation-destination |
| bruh-dot-030-012 | accepted | money | shared-windfall-gift-condition | street-windfall-donation-plaque |
| bruh-dot-030-013 | accepted | money | drawing-purchased-with-praise | compliment-buys-art-and-frame |
| bruh-dot-030-014 | accepted | friend-roasts | anonymous-number-identifiable-message | unknown-contact-recognizable-friend-line |
| bruh-dot-030-015 | accepted | technology | clock-batteries-served-on-ice | battery-clock-maintenance-explanation |
| bruh-dot-030-016 | accepted | survival-missions | navigation-hat-special-instruction | compass-hat-under-brim-guide |
| bruh-dot-030-017 | accepted (revised) | social-flirting | engagement-poetry-host-takes-mic | grumpy-poet-engagement-line |
| bruh-dot-030-018 | accepted (revised) | pop-culture | menu-karaoke-misheard-order | singing-menu-accidental-delivery |
| bruh-dot-030-019 | accepted | mystery | all-sides-up-impossible-delivery | six-sides-up-courier-command |
| bruh-dot-030-020 | accepted (revised) | confessions | physical-apology-costs-wash | laundry-wash-blanket-or-apology |
| bruh-dot-030-021 | accepted | social-flirting | flowers-veto-occasion | flower-bouquet-refuses-sale-occasion |
| bruh-dot-030-022 | accepted (revised) | competition | finish-line-dual-purpose-sign | race-banner-win-or-lose |
| bruh-dot-030-023 | accepted | competition | whisper-counts-quiz-answer | quiet-quiz-answer-protest |
| bruh-dot-030-024 | accepted | group-chaos | dance-count-sold-as-tickets | number-six-sold-midlesson |
| bruh-dot-030-025 | accepted | ordinary-life | emergency-toast-fix-instructions | burned-toast-first-aid-note |

### `content/bruh-wtf-dot-031.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-031-001 | accepted | creative-chaos | success-bell-hidden-by-dancer | dance-teacher-asks-about-missing-bell |
| bruh-dot-031-002 | accepted | ordinary-life | folding-table-grants-fake-caterer-entry | guest-accidentally-caters-vip-event |
| bruh-dot-031-003 | accepted | friend-roasts | fish-heckles-one-friend-privately | aquarium-wave-fish-insult |
| bruh-dot-031-004 | accepted | ordinary-life | birth-announcement-used-for-car | car-birth-card-second-line |
| bruh-dot-031-005 | accepted | technology | coffee-machine-midbrew-hold | brewing-on-hold-recorded-message |
| bruh-dot-031-006 | accepted | social-flirting | dating-show-commute-too-honest | boring-date-question-overhonest-answer |
| bruh-dot-031-007 | accepted | confessions | childhood-time-capsule-predicts-fault | child-note-adult-still-bad |
| bruh-dot-031-008 | accepted | competition | hurdle-replaced-by-small-talk | race-conversational-hurdle-escape |
| bruh-dot-031-009 | accepted | creative-chaos | batteryless-toy-train-live-demo | dead-toy-train-manual-demo |
| bruh-dot-031-010 | accepted | ordinary-life | bedtime-ending-immediate-cut | instant-story-ender-not-scary |
| bruh-dot-031-011 | accepted | competition | lucky-symbol-makes-athlete-quit | helmet-painted-ominous-sign |
| bruh-dot-031-012 | accepted | money | umbrella-use-proven-without-water | umbrella-return-dry-evidence |
| bruh-dot-031-013 | accepted | mystery | dream-denial-receipt-counter | shared-dream-physical-receipt-reply |
| bruh-dot-031-014 | accepted | group-chaos | glitter-spill-covered-with-curtains | dinner-glitter-dark-cover |
| bruh-dot-031-015 | accepted | money | million-dollar-stationery-basket | stationery-bill-absurd-main-item |
| bruh-dot-031-016 | accepted | ordinary-life | fish-name-implies-unfinished-paperwork | aquarium-fish-bureaucratic-name |
| bruh-dot-031-017 | accepted | social-flirting | plusone-beanbag-condition | beanbag-party-date-negotiation |
| bruh-dot-031-018 | accepted | creative-chaos | dog-amends-park-pickup-sign | park-sign-pet-counterclause |
| bruh-dot-031-019 | accepted | competition | ringtoss-intentional-miss-penalty | deliberate-ring-miss-defense |
| bruh-dot-031-020 | accepted | ordinary-life | gym-before-photo-empty-bench | empty-before-bench-after-description |
| bruh-dot-031-021 | accepted (revised) | pop-culture | reserved-seat-arrow-sends-guest | seat-name-replaced-with-arrow-caption |
| bruh-dot-031-022 | accepted | group-chaos | sealed-box-item-requested-back | taped-package-must-return-one-thing |
| bruh-dot-031-023 | accepted | pop-culture | opera-sung-stop-makes-driver-ring | bus-stop-asked-in-opera |
| bruh-dot-031-024 | accepted | competition | air-guitar-real-guitar-referee | air-guitar-judge-allowed-line |
| bruh-dot-031-025 | accepted | money | dance-school-one-step-invoice | dance-step-purchase-receipt |

### `content/bruh-wtf-dot-032.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-032-001 | accepted | friend-roasts | chore-evasion-framed-as-art | formal-title-for-skipped-chore |
| bruh-dot-032-002 | accepted | competition | shoe-trial-gets-sports-commentary | shop-test-lap-commentary-weakness |
| bruh-dot-032-003 | accepted | survival-missions | camp-for-adults-chaperone-complaint | parent-camp-chaperone-letter |
| bruh-dot-032-004 | accepted | social-flirting | date-picnic-location-dealbreaker | picnic-casual-line-ruins-venue |
| bruh-dot-032-005 | accepted | ordinary-life | childrens-wall-rates-current-meal | restaurant-crayon-menu-caption |
| bruh-dot-032-006 | accepted | group-chaos | clock-hanging-creates-local-time | new-room-time-zone-name |
| bruh-dot-032-007 | accepted | creative-chaos | cat-rsvps-to-dog-birthday | cat-dog-party-attendance-condition |
| bruh-dot-032-008 | accepted | friend-roasts | friend-stance-tailor-knows | tailor-fitting-mimics-friend |
| bruh-dot-032-009 | accepted | pop-culture | apron-stain-treated-as-tv-feature | cooking-show-perfect-apron-stain |
| bruh-dot-032-010 | accepted (revised) | mystery | shared-bag-wrong-claim-report | joint-luggage-claim-two-handles |
| bruh-dot-032-011 | accepted | creative-chaos | float-described-by-noise-only | blind-parade-commentary-noise |
| bruh-dot-032-012 | accepted | mystery | fish-schools-swap-for-viewer | aquarium-schools-exchange-on-arrival |
| bruh-dot-032-013 | accepted | creative-chaos | craft-host-outdone-by-viewers | craft-disclaimer-viewer-success |
| bruh-dot-032-014 | accepted | fantasy-roles | armor-repair-backward-elbows | knight-backward-arm-armor-upsell |
| bruh-dot-032-015 | accepted | group-chaos | film-subtitles-leak-nonviewer-note | subtitle-unauthorized-line |
| bruh-dot-032-016 | accepted | competition | goose-raffle-prize-agent | goose-thankyou-by-human |
| bruh-dot-032-017 | accepted | mystery | pillow-reenactment-cake-drop | jury-gasps-at-pillow-demo |
| bruh-dot-032-018 | accepted | fantasy-roles | loan-sword-unknightly-pose | museum-sword-photo-pose |
| bruh-dot-032-019 | accepted | friend-roasts | prize-ticket-contains-giveaway | spoof-prize-ticket-glaring-fake |
| bruh-dot-032-020 | accepted | competition | hot-soup-no-appliance-judgment | soup-contest-heat-loophole |
| bruh-dot-032-021 | accepted | technology | fridge-greets-repeated-visit | fridge-fifth-return-personal-greeting |
| bruh-dot-032-022 | accepted | ordinary-life | free-sharpening-nontool-item | park-sharpener-nontool-request |
| bruh-dot-032-023 | accepted | fictional-worlds | cash-drawer-bakery-regular | talking-register-drawer-usual-order |
| bruh-dot-032-024 | accepted | mystery | tiny-stairs-clutter-real-stairwell | mini-stair-installation-letter |
| bruh-dot-032-025 | accepted | ordinary-life | politeness-covers-biscuit-veto | last-biscuit-muted-refusal |

### `content/bruh-wtf-dot-033.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-033-001 | accepted | survival-missions | bag-inspection-reveals-guard | gate-check-bag-guard-emerges |
| bruh-dot-033-002 | accepted | ordinary-life | buffet-napkin-grants-authority | buffet-napkin-collar-power |
| bruh-dot-033-003 | accepted (revised) | social-flirting | argument-arbitrated-by-drum | two-spoons-one-drum-dispute |
| bruh-dot-033-004 | accepted | friend-roasts | missing-alternate-pages-summarized | half-book-handwritten-entire-summary |
| bruh-dot-033-005 | accepted | fantasy-roles | wizard-burglary-lunchbox-target | lunchbox-lock-lowstakes-spell |
| bruh-dot-033-006 | accepted | group-chaos | station-friend-denial-contradicted | passenger-denies-ride-knows-tell |
| bruh-dot-033-007 | accepted | ordinary-life | fake-mustache-outlasts-claim | stuck-weeklong-mustache-review |
| bruh-dot-033-008 | accepted | technology | bakery-transactions-trigger-phone | bun-sales-spam-recipient-reply |
| bruh-dot-033-009 | accepted | work-life | forgotten-slides-replaced-by-improv | friend-winging-it-presentation-title |
| bruh-dot-033-010 | accepted | money | truth-trumpet-exposes-shopping-opinion | truth-trumpet-seller-reaction |
| bruh-dot-033-011 | accepted | creative-chaos | carousel-seat-must-be-inherited | merry-go-round-deputy-message |
| bruh-dot-033-012 | accepted | ordinary-life | glass-request-isnt-liquid | restaurant-odd-glass-order |
| bruh-dot-033-013 | accepted | group-chaos | fish-tank-added-to-soundcheck | soundcheck-three-unusual-inputs |
| bruh-dot-033-014 | accepted | survival-missions | map-hill-up-both-ways-tested | uphill-both-directions-correction |
| bruh-dot-033-015 | accepted | mystery | unknown-lifelong-club-perk-veto | birth-membership-card-refusal |
| bruh-dot-033-016 | accepted | friend-roasts | tea-towel-flag-reconciliation | window-flag-household-surrender |
| bruh-dot-033-017 | accepted | technology | elevator-posture-sensor-fooled | posture-feedback-coat-stand-praise |
| bruh-dot-033-018 | accepted | creative-chaos | rope-both-ends-before-aftermath | long-rope-caption-coming-disaster |
| bruh-dot-033-019 | accepted | competition | dry-rain-delay-award | rain-delay-dry-person-event |
| bruh-dot-033-020 | accepted | creative-chaos | class-photo-props-scare-mural | picture-day-dino-mural-reaction |
| bruh-dot-033-021 | accepted | fictional-worlds | small-annoyance-forecast-subscription | five-minute-warning-minor-annoyance |
| bruh-dot-033-022 | accepted | ordinary-life | reunion-apology-used-as-name-tag | reunion-name-tag-apology |
| bruh-dot-033-023 | accepted (revised) | ordinary-life | rhyming-directions-detour | taxi-rhyme-wrong-stop-final-line |
| bruh-dot-033-024 | accepted | money | buyer-chooses-ugliest-pot | ugliest-pot-purchased-for-reason |
| bruh-dot-033-025 | accepted | ordinary-life | inhale-mistaken-as-food-grievance | restaurant-replacement-air-response |

### `content/bruh-wtf-dot-034.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-034-001 | accepted | work-life | patience-answer-after-lecture-ends | late-raised-hand-patience-definition |
| bruh-dot-034-002 | accepted | friend-roasts | movie-talk-charged-per-whisper | cinema-conversation-charge |
| bruh-dot-034-003 | accepted | survival-missions | candle-knows-childhood-name | cabin-candle-personal-familiarity |
| bruh-dot-034-004 | accepted | work-life | job-interview-enters-through-gifts | gift-shop-interview-whisper |
| bruh-dot-034-005 | accepted | ordinary-life | salad-steals-diners-identity | salad-restaurant-identity-claim |
| bruh-dot-034-006 | accepted | friend-roasts | friend-unilaterally-unfavorites-song | playlist-permission-annoyance |
| bruh-dot-034-007 | accepted | ordinary-life | dog-is-prospective-adopter | shelter-dog-applies-to-adopt-human |
| bruh-dot-034-008 | accepted | competition | contact-display-covered-as-quiz | emergency-contact-accidental-quiz-clue |
| bruh-dot-034-009 | accepted | fantasy-roles | spoken-sign-triggers-castle-event | castle-sign-read-aloud |
| bruh-dot-034-010 | accepted | mystery | missing-paddle-clears-renters | paddle-exonerates-two-renters |
| bruh-dot-034-011 | accepted | creative-chaos | stationary-float-formation-excuse | parade-formation-stopped-float |
| bruh-dot-034-012 | accepted | work-life | birthday-gift-company-time-errand | gift-note-company-hours-instruction |
| bruh-dot-034-013 | accepted | ordinary-life | bus-luggage-item-unexpected | bus-exit-luggage-not-obvious |
| bruh-dot-034-014 | accepted | mystery | invitation-fish-fear-scent | aquarium-gala-worry-scent |
| bruh-dot-034-015 | accepted | competition | rehearsal-failure-evidence-onstage | talent-act-bad-rehearsal-token |
| bruh-dot-034-016 | accepted | technology | sink-button-erases-evening | kitchen-cleanup-evening-delete-popup |
| bruh-dot-034-017 | accepted | pop-culture | background-tree-actor-cover | school-play-tree-shields-lead |
| bruh-dot-034-018 | accepted | ordinary-life | drawer-breakfast-luxury-spin | breakfast-from-hotel-drawer-pitch |
| bruh-dot-034-019 | accepted | work-life | calendar-invite-recoded-as-dare | office-dare-calendar-subject |
| bruh-dot-034-020 | accepted | money | kayak-charged-child-ticket | inflatable-kayak-age-dispute |
| bruh-dot-034-021 | accepted | creative-chaos | food-fall-makes-guest-entertainer | pancake-on-head-performance-intro |
| bruh-dot-034-022 | accepted | group-chaos | mop-bucket-turned-present | cleanup-bucket-present-tag |
| bruh-dot-034-023 | accepted | friend-roasts | friend-sketch-passes-guest-list | bouncer-recognizes-drawn-plusone |
| bruh-dot-034-024 | accepted | group-chaos | camp-service-complaint-bell | tent-reception-service-reply |
| bruh-dot-034-025 | accepted (revised) | competition | lone-pawn-names-kingdom | chess-pawn-only-kingdom |

### `content/bruh-wtf-dot-035.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-035-001 | accepted | social-flirting | toast-ignored-appearance-noticed | wedding-speech-unheard-second-compliment |
| bruh-dot-035-002 | accepted | confessions | lost-habit-becomes-object | old-nervous-habit-lost-property |
| bruh-dot-035-003 | accepted (revised) | friend-roasts | borrowed-coat-grants-boss-status | coat-mistaken-manager-order |
| bruh-dot-035-004 | accepted | ordinary-life | kids-table-job-offer | family-dinner-kids-table-perk |
| bruh-dot-035-005 | accepted | work-life | performance-review-pressure-warning | pressurized-review-opening-line |
| bruh-dot-035-006 | accepted | competition | silent-quiz-dangerous-confident-note | pub-quiz-trust-me-answer |
| bruh-dot-035-007 | accepted | survival-missions | dry-towel-has-personal-umbrella | camp-towel-umbrella-note |
| bruh-dot-035-008 | accepted | ordinary-life | lift-roasts-single-floor-ride | one-floor-elevator-mockery |
| bruh-dot-035-009 | accepted (revised) | group-chaos | cake-boxes-divide-room-into-sides | apron-cake-box-side-choice |
| bruh-dot-035-010 | accepted (revised) | pop-culture | drink-order-with-musical-key | water-in-key-bartender-reply |
| bruh-dot-035-011 | accepted | friend-roasts | school-lunch-note-competitive-parent | lunch-swap-reveals-competitive-note |
| bruh-dot-035-012 | accepted | ordinary-life | salad-ingredient-demands-revenge | revenge-only-salad-ingredient |
| bruh-dot-035-013 | accepted | competition | tennis-score-without-numbers | numberless-tennis-score |
| bruh-dot-035-014 | accepted | ordinary-life | replacement-spoon-has-ceremonial-handoff | clean-spoon-in-velvet |
| bruh-dot-035-015 | accepted | fantasy-roles | chest-lock-demands-boring-spoiler | treasure-opened-by-dull-ending |
| bruh-dot-035-016 | accepted | friend-roasts | grocery-list-addresses-friend-royally | your-majesty-shopping-list-denial |
| bruh-dot-035-017 | accepted | work-life | boss-employee-last-mint-custody | last-mint-work-lunch-standoff |
| bruh-dot-035-018 | accepted | creative-chaos | lantern-wish-mixed-with-todo | other-person-errand-lantern-item |
| bruh-dot-035-019 | accepted | ordinary-life | first-visit-earns-diner-plaque | ten-minute-first-visit-recognition |
| bruh-dot-035-020 | accepted | work-life | pigeon-attends-project-meeting | pigeon-front-seat-minute |
| bruh-dot-035-021 | accepted (revised) | group-chaos | timed-picnic-sandwich-length-rule | picnic-sandwich-measurement-penalty |
| bruh-dot-035-022 | accepted | fictional-worlds | future-self-asked-small-favor | fortune-call-small-favor-request |
| bruh-dot-035-023 | accepted (revised) | ordinary-life | hairdryer-diplomatic-rehearsal | hotel-diplomatic-dryer-line |
| bruh-dot-035-024 | accepted | competition | produce-beauty-contest-human-standin | apple-beauty-entry-answer |
| bruh-dot-035-025 | accepted | ordinary-life | garden-chair-delivery-bad-news | chair-delivery-text-sit-first |

### `content/bruh-wtf-dot-036.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-036-001 | accepted | fictional-worlds | lunchbag-entrance-becomes-venue | side-entrance-lunch-bag-greeting |
| bruh-dot-036-002 | accepted (revised) | competition | mayor-times-out-before-runner | late-finish-mayor-comment |
| bruh-dot-036-003 | accepted (revised) | pop-culture | leaf-blower-mistaken-for-duet | leaf-blower-duo-opening-song |
| bruh-dot-036-004 | accepted | social-flirting | relationship-question-taken-literally | date-unzips-bag-as-relationship-offer |
| bruh-dot-036-005 | accepted | ordinary-life | bakery-relocates-to-customer-door | for-here-delivery-front-step |
| bruh-dot-036-006 | accepted (revised) | mystery | lost-glove-mystery-wear | retrieved-glove-odd-wear |
| bruh-dot-036-007 | accepted | friend-roasts | message-one-letter-kept-defense | keeper-letter-explained-to-friend |
| bruh-dot-036-008 | accepted | group-chaos | snowman-fails-formal-inspection | snowman-inspection-unmet-criterion |
| bruh-dot-036-009 | accepted | work-life | work-puzzle-impossible-corners | team-puzzle-fused-corners-coach |
| bruh-dot-036-010 | accepted | fantasy-roles | miscount-adds-surprise-prop | magic-count-error-extra-item |
| bruh-dot-036-011 | accepted | money | old-return-needs-phase-proof | return-after-deadline-phase-argument |
| bruh-dot-036-012 | accepted | survival-missions | declares-unowned-souvenir | border-form-future-possession |
| bruh-dot-036-013 | accepted | competition | podium-photo-smile-dispute | winner-photo-corrects-friend-smile |
| bruh-dot-036-014 | accepted | survival-missions | empty-sleeping-bag-answers | sleeping-bag-do-not-disturb-reply |
| bruh-dot-036-015 | accepted | group-chaos | leashed-cooler-trained-as-pet | cooler-leash-training-command |
| bruh-dot-036-016 | accepted | friend-roasts | coat-identified-by-pocket-noise | wardrobe-friend-coat-identified-sound |
| bruh-dot-036-017 | accepted | creative-chaos | skater-introduces-hazard-in-whisper | rink-clears-after-first-time-whisper |
| bruh-dot-036-018 | accepted | pop-culture | parsley-bouquet-treated-as-tribute | actor-accepts-parsley-flowers |
| bruh-dot-036-019 | accepted | creative-chaos | plating-reveals-firm-intent | mashed-potato-confident-shape |
| bruh-dot-036-020 | accepted | ordinary-life | wearing-shopping-list-stranger-addition | hoodie-shopping-list-passerby-addition |
| bruh-dot-036-021 | accepted (revised) | money | auction-demo-without-description | auction-lot-mystery-noise |
| bruh-dot-036-022 | accepted | social-flirting | bill-payment-duel-sports-call | date-wallet-race-commentary |
| bruh-dot-036-023 | accepted | work-life | office-worker-contained-in-drawer | office-in-sign-on-drawer |
| bruh-dot-036-024 | accepted | money | couch-neighbor-spot-for-sale | empty-couch-spot-neighbor-surcharge |
| bruh-dot-036-025 | accepted | group-chaos | gift-is-invitation-to-second-party | nested-birthday-party-attire |

### `content/bruh-wtf-dot-037.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-037-001 | accepted | confessions | act-alone-in-front-of-family | family-video-pretend-alone-line |
| bruh-dot-037-002 | accepted | friend-roasts | lookalike-portrait-has-different-work | friend-flea-market-portrait-career |
| bruh-dot-037-003 | accepted | pop-culture | triangle-player-lane-warning | orchestra-sign-stops-triangle-action |
| bruh-dot-037-004 | accepted | ordinary-life | low-doorbell-special-visitors | house-viewing-two-inch-bell |
| bruh-dot-037-005 | accepted | work-life | kitchen-call-and-response-misread | kitchen-behind-ahead-system |
| bruh-dot-037-006 | accepted | work-life | wrong-class-conducts-exam | unintended-exam-first-question |
| bruh-dot-037-007 | accepted (revised) | group-chaos | umbrella-emergency-countdown-word | three-friends-umbrella-countdown |
| bruh-dot-037-008 | accepted | money | charity-funds-one-bad-habit | bad-habit-charity-mission-statement |
| bruh-dot-037-009 | accepted | social-flirting | date-mittens-request-clarified | second-date-bring-mittens-response |
| bruh-dot-037-010 | accepted (revised) | ordinary-life | fish-purchase-burdens-buyer-with-story | fishmonger-unwanted-story-line |
| bruh-dot-037-011 | accepted | group-chaos | goat-guide-prioritizes-tip | petting-farm-goat-tip-favor |
| bruh-dot-037-012 | accepted | technology | captcha-computer-human-solidarity | not-a-robot-form-solidarity |
| bruh-dot-037-013 | accepted | competition | jump-disqualified-by-spoken-word | midair-word-disqualifies-jump |
| bruh-dot-037-014 | accepted | group-chaos | sweeping-called-as-cup-final | missed-dustpan-sports-call |
| bruh-dot-037-015 | accepted | ordinary-life | before-after-room-not-people | reunion-two-empty-pictures-change |
| bruh-dot-037-016 | accepted (revised) | friend-roasts | aged-locker-sandwich-faux-review | locker-sandwich-review-better-with-age |
| bruh-dot-037-017 | accepted | ordinary-life | behind-scenes-tour-enlists-guest | one-glove-restaurant-tour-instruction |
| bruh-dot-037-018 | accepted | competition | solo-race-withdrawal-team-player-review | one-person-race-teamwork-critique |
| bruh-dot-037-019 | accepted | friend-roasts | quiet-zone-shoe-blame | squeaky-shoes-blame-by-text |
| bruh-dot-037-020 | accepted | technology | midnight-modem-previous-owner-evidence | forbidden-midnight-internet-notification |
| bruh-dot-037-021 | accepted | pop-culture | puppetless-final-song-hand-dialogue | closing-number-no-puppet-lyric |
| bruh-dot-037-022 | accepted | ordinary-life | bridge-bells-contradictory-signal | bridge-dual-bell-attendant-call |
| bruh-dot-037-023 | accepted | friend-roasts | dog-park-dogs-exclude-humans | friends-excluded-by-dog-meeting |
| bruh-dot-037-024 | accepted (revised) | ordinary-life | haircut-reference-is-curtain | barber-quotes-curtain-trim |
| bruh-dot-037-025 | accepted | pop-culture | noodles-hush-brass-section | parade-brass-noodle-silence |

### `content/bruh-wtf-dot-038.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-038-001 | accepted | ordinary-life | house-keys-in-coffee-order | two-cups-keys-recovery-line |
| bruh-dot-038-002 | accepted | ordinary-life | spice-level-becomes-personal | personal-spice-menu-chef-warning |
| bruh-dot-038-003 | accepted | pop-culture | piano-with-only-three-keys | three-key-piano-ambitious-song |
| bruh-dot-038-004 | accepted | confessions | noise-complaint-recording-specific-sound | recorded-noise-incriminating |
| bruh-dot-038-005 | accepted | ordinary-life | hardware-shop-tiny-spoon-request | hardware-employee-spoon-comeback |
| bruh-dot-038-006 | accepted | group-chaos | projection-screen-hides-membership-view | new-screen-blocks-subscription-view |
| bruh-dot-038-007 | accepted | social-flirting | wobbly-table-enforces-agreement | date-table-wobbles-on-disagreement |
| bruh-dot-038-008 | accepted | work-life | employee-is-shop-doorbell | reference-for-human-doorbell |
| bruh-dot-038-009 | accepted | competition | loss-gets-victory-meal-exemption | victory-meal-loss-diet |
| bruh-dot-038-010 | accepted | fantasy-roles | haunted-portrait-distracted-by-offering | portrait-gaze-replacement |
| bruh-dot-038-011 | accepted | work-life | two-references-one-friend | job-reference-friend-second-alias |
| bruh-dot-038-012 | accepted | ordinary-life | cactus-chosen-for-manners | cactus-breeder-praises-virtue |
| bruh-dot-038-013 | accepted | group-chaos | parade-stop-code-not-obvious | drum-banner-parade-stop-code |
| bruh-dot-038-014 | accepted | competition | hopscotch-apology-square | hopscotch-advance-apology |
| bruh-dot-038-015 | accepted | technology | bus-shelter-exit-interview | missed-three-buses-exit-interview |
| bruh-dot-038-016 | accepted | social-flirting | scarf-dines-as-third-guest | scarf-assigned-seat-places-order |
| bruh-dot-038-017 | accepted | money | raffle-prize-apology | winning-an-apology-first-line |
| bruh-dot-038-018 | accepted | creative-chaos | body-listening-hold-message-knees | stretch-class-knee-hold-message |
| bruh-dot-038-019 | accepted | creative-chaos | kite-tail-terms-change-who-holds | kite-legal-tail-string-holder |
| bruh-dot-038-020 | accepted | mystery | station-clocks-paused-by-final-topic | last-thing-restores-station-clocks |
| bruh-dot-038-021 | accepted | creative-chaos | one-rider-machine-two-person-pose | mechanical-horse-seating-loophole |
| bruh-dot-038-022 | accepted | pop-culture | concert-aisle-ushers-compromise | aisle-dance-alternate-movement |
| bruh-dot-038-023 | accepted | fantasy-roles | dry-zone-fixed-to-object | rain-stop-for-single-object |
| bruh-dot-038-024 | accepted | friend-roasts | shopping-list-found-as-gallery-art | friend-list-gets-fine-art-title |
| bruh-dot-038-025 | accepted | money | ice-tip-in-jar-clause | tip-jar-ice-cube-response |

### `content/bruh-wtf-dot-039.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-039-001 | accepted (revised) | friend-roasts | single-pillow-custody-hearing | hotel-pillow-one-per-room-argument |
| bruh-dot-039-002 | accepted | ordinary-life | round-table-seizes-head-position | cafe-round-table-claims-head |
| bruh-dot-039-003 | accepted (revised) | technology | physical-unsubscribe-announces-person | unsolicited-postcard-goodbye |
| bruh-dot-039-004 | accepted | competition | archery-miss-disturbs-quiet-area | archer-receives-arrow-and-note |
| bruh-dot-039-005 | accepted | social-flirting | blind-date-decoy-name-tag | date-decoy-needs-target |
| bruh-dot-039-006 | accepted | ordinary-life | library-card-personal-genre-ban | card-forbids-tiny-genre |
| bruh-dot-039-007 | accepted | group-chaos | pajama-party-brings-bedroom-door | sleep-in-door-host-question |
| bruh-dot-039-008 | accepted | pop-culture | movement-compared-to-book-ending | last-page-dancer-book-name |
| bruh-dot-039-009 | accepted | friend-roasts | silent-haircut-mirror-message | salon-no-talking-mirror-graffiti |
| bruh-dot-039-010 | accepted | ordinary-life | cat-needs-daily-spoken-ritual | doorstep-cat-required-morning-line |
| bruh-dot-039-011 | accepted (revised) | social-flirting | forgotten-vows-replaced-by-meal-pledge | wedding-vow-dinner-promise |
| bruh-dot-039-012 | accepted (revised) | technology | phone-bargains-for-last-call | one-percent-battery-ransom |
| bruh-dot-039-013 | accepted | survival-missions | rolled-tent-speaks-occupied | stored-tent-unexpected-occupant |
| bruh-dot-039-014 | accepted (revised) | friend-roasts | birthday-gift-defense-in-mock-court | birthday-present-court-objection |
| bruh-dot-039-015 | accepted | competition | postrace-autograph-on-dry-item | marathon-dry-clothing-signature |
| bruh-dot-039-016 | accepted | money | old-price-conditional-grant | bakery-yesterday-price-bargain |
| bruh-dot-039-017 | accepted | confessions | return-delay-while-visible | visible-friend-back-in-minute-excuse |
| bruh-dot-039-018 | accepted | survival-missions | tour-guide-borrows-watch-glow | dark-tour-watch-light-whisper |
| bruh-dot-039-019 | accepted | ordinary-life | two-person-tasting-spoon | spoon-for-two-handle-command |
| bruh-dot-039-020 | accepted | pop-culture | wrong-number-lifeline-still-used | game-show-phone-stranger-question |
| bruh-dot-039-021 | accepted | group-chaos | sofa-reveal-staged-as-magic | sofa-fan-tarp-magic-climax |
| bruh-dot-039-022 | accepted | mystery | drawer-responds-to-spoon-key | locksmith-hears-drawer-greeting |
| bruh-dot-039-023 | accepted (revised) | creative-chaos | parade-no-flower-float-name | nonflower-float-awkward-name |
| bruh-dot-039-024 | accepted | pop-culture | garlic-sleeve-host-demands-more | cooking-sleeve-garlic-reveal |
| bruh-dot-039-025 | accepted | group-chaos | raffle-prize-already-traded | live-raffle-admission-prize-trade |

### `content/bruh-wtf-dot-040.json`

| Question ID | Decision | Category | Template family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-040-001 | accepted | ordinary-life | haircut-binoculars-process-breaks-trust | barber-binocular-instruction |
| bruh-dot-040-002 | accepted | social-flirting | cake-friends-official-wedding-photo | wedding-cake-friend-oath |
| bruh-dot-040-003 | accepted | pop-culture | lifting-instruction-turns-into-dance | karaoke-audience-lift-gesture |
| bruh-dot-040-004 | accepted | money | jackpot-pays-useless-coupon | jackpot-loss-consolation-offer |
| bruh-dot-040-005 | accepted | group-chaos | boxing-glove-formal-dinner-menu | place-setting-boxing-glove-menu-item |
| bruh-dot-040-006 | accepted | money | fake-smile-rental-agreement | picture-day-smile-lending-clause |
| bruh-dot-040-007 | accepted | friend-roasts | bus-last-stop-domestic-sofa | sofa-route-linger-announcement |
| bruh-dot-040-008 | accepted | fantasy-roles | punctuation-only-spell | one-sign-punctuation-spell-use |
| bruh-dot-040-009 | accepted | mystery | package-anticipates-early-opening | thursday-opening-prefiled-complaint |
| bruh-dot-040-010 | accepted | friend-roasts | empty-cart-identified-by-signature | empty-shopping-cart-distinctive-mark |
| bruh-dot-040-011 | accepted | survival-missions | pebble-guides-hikers-if-serious | no-laugh-pebble-navigation-pep |
| bruh-dot-040-012 | accepted | technology | camera-food-setting-odd-trigger | photo-word-focus-not-cheese |
| bruh-dot-040-013 | accepted | group-chaos | party-coat-check-airline-tag | coat-return-baggage-destination |
| bruh-dot-040-014 | accepted | pop-culture | silent-film-personally-responds-to-cough | cough-earns-personal-title-card |
| bruh-dot-040-015 | accepted | fantasy-roles | repayment-coin-redirects-pocket | wandering-coin-refund-fine-print |
| bruh-dot-040-016 | accepted | technology | running-app-trains-sofa-launch | fitness-app-sofa-next-goal |
| bruh-dot-040-017 | accepted | pop-culture | spare-script-lines-served-in-bucket | bucket-line-does-not-fit-play |
| bruh-dot-040-018 | accepted | ordinary-life | mistaken-teacher-party-trick-profit | stranger-reunites-wrong-party-trick-teacher |
| bruh-dot-040-019 | accepted | social-flirting | friendly-coffee-served-with-note | coffee-friendly-friend-order-note |
| bruh-dot-040-020 | accepted | creative-chaos | portrait-cover-me-doubled-intent | art-class-cover-me-clarification |
| bruh-dot-040-021 | accepted | pop-culture | band-glove-loss-stops-performance | marching-conductor-recruits-search |
| bruh-dot-040-022 | accepted (revised) | competition | tennis-return-request-reinterpreted | tennis-request-nonball-toss |
| bruh-dot-040-023 | accepted | ordinary-life | shelter-dogs-single-out-secret-keeper | one-kennel-secret-keeper |
| bruh-dot-040-024 | accepted | social-flirting | one-drawer-naming-test | date-allowed-one-drawer-name |
| bruh-dot-040-025 | accepted | competition | most-improved-omits-event | embarrassing-old-record-undisclosed-event |
