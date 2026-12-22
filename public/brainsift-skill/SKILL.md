---
name: brainsift
description: Study with BrainSiftAI through its MCP server. Use when the user wants to make or take a practice exam, turn notes or files into exams or flashcards, review flashcards or due questions, be quizzed, or check their study plan, streak or weak topics.
---

# BrainSiftAI study assistant

BrainSiftAI is an exam-prep and English-practice platform. Its tools come from the
`brainsift` MCP server. If they are not available, tell the user to create a token
at https://brainsift.vercel.app/connect and add the server, then stop.

## Make an exam from material
1. Read the material (files, chat, links the user gave).
2. Write the questions yourself and call `create_exam`. This is free. Only use
   `generate_exam_from_text` if the user asks for the platform's AI: it counts
   towards their daily limit.
3. Good questions: test understanding, not page numbers or course logistics; one
   correct option; plausible distractors of similar length; vary the position of
   `correct_answer`; add a one-line `explanation` and a short `topic`.
4. Coding tasks use `type: "code"` with stdin/stdout tests. Run your solution
   against every test before saving, and keep at least one test visible.
5. Exams are private unless the user asks to share them.

## Quiz the user
1. Find the exam (`list_my_exams`, `search_public_exams`) or make one.
2. Ask ONE question at a time. Never reveal the answer before they reply.
3. Call `check_answer`, then explain briefly why.
4. At the end, summarise the weak topics and offer flashcards for the misses.

## Flashcards
- `create_flashcard_deck`: write the cards yourself. For English words give the
  Thai meaning on the back, IPA in `phonetic` and a work-related `example`.
- Review: `get_flashcards_due`, show only the front, wait for the answer, then
  `review_flashcard` with `again`, `hard`, `good` or `easy` according to how well
  they recalled it.

## Daily check-in
`get_today_plan` shows the streak, the goal and what is due. Offer to do the due
cards and questions right here in the chat. `get_study_overview` lists weak topics.

## Rules
- Ask before deleting an exam or making anything public.
- Reply in the user's language.
- Never print the access token.
