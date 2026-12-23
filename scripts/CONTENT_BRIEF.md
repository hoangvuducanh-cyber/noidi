# Content brief — situation decks for "Nói Đi"

Write situation decks as JSON files in public/decks/, exactly the format of public/decks/cafe-order.json (read it first).
Audience: Vietnamese adults who want to SPEAK everyday English (not exams). Each sentence must be something a native speaker
really says in that situation today — short (mostly 4-10 words, max 16), spoken register, contractions welcome.

Per file:
- id = file name without .json (kebab-case), phrases[i].id = `${id}-${i+1}`.
- 10 phrases, ordered the way the conversation flows (both what the learner says and key things they will HEAR and must understand).
- vi: natural Vietnamese meaning (how a Vietnamese person would say it), NOT word-by-word.
- chunks: 1-3 key chunks that appear verbatim in `en`, each with a short vi.
- slots: on ~half the phrases, a reusable pattern with "___" and 3 options so the learner can make their own sentences.
- alt: 1-2 other natural ways to say it.
- roleplay: aiRole, userRole, goal (English, one sentence the AI can check), goalVi (the same goal in short everyday Vietnamese, shown to the learner), opener (the AI's first line).
- level A2/B1/B2, category one of: work, travel, food, social, interview, online, daily, shopping, health.

After writing, run `node scripts/decks.mjs` and fix every reported problem until it prints OK. Then commit.
Do not edit any other file.

## Situations (write the files listed in YOUR half)
Half A:
greetings-small-talk (social A2), introduce-yourself (social A2), making-plans (social A2), asking-directions (travel A2),
airport-checkin (travel A2), hotel-checkin (travel A2), taxi-grab (travel A2), restaurant-order (food A2),
restaurant-problem (food B1), street-food (food A2), shopping-clothes (shopping A2), returning-item (shopping B1),
supermarket (shopping A2), at-the-doctor (health B1), pharmacy (health A2), phone-call-basics (daily B1),
apologizing (social A2), thanking-complimenting (social A2), asking-for-help (daily A2), weather-weekend-chat (social A2)
Half B:
first-day-at-work (work A2), meeting-small-talk (online B1), online-meeting (online B1), giving-opinion (work B1),
agreeing-disagreeing (work B1), asking-clarification (work A2), updating-progress (work B1), asking-a-favor-at-work (work B1),
job-interview-intro (interview B1), job-interview-strengths (interview B2), talking-about-hobbies (social A2),
talking-about-family (social A2), talking-about-vietnam (social B1), making-friends-abroad (social B1),
complaining-politely (daily B1), bank-and-money (daily B1), renting-apartment (daily B1), gym-and-sports (social A2),
movies-and-music (social A2), ending-a-conversation (social A2)
