# Slide Tutor

Upload a lecture PDF or slide image. The app renders the slide in your browser.
When you request an explanation, Gemini inventories the slide and drafts the
content. Claude reviews that draft against the same image and returns the full
explanation, separate revision notes, optional labels, and any unreadable details.

## Run locally

Use Node.js 24. Run `npm ci` and `npm run build`. Serve the `public` directory
to try the sample. For the live backend, run `npx vercel dev` with the variables
below in `.env.local`.

## Deploy to Vercel

Import this directory as a Vercel project, or run `npx vercel deploy --prod`
after signing in. The project settings are in `vercel.json`.

Add these sensitive environment variables in **Settings → Environment Variables**
and deploy again after setting them:

- `GOOGLE_GENERATIVE_AI_API_KEY` from Google AI Studio.
- `ANTHROPIC_API_KEY` from the Claude Console.
- `STUDY_PASSCODE`, a strong randomly generated passcode you choose for the app.

Set `GEMINI_MODEL` or `CLAUDE_MODEL` to override the defaults in `.env.example`
if your keys use different multimodal models. The app does not accept provider
keys through the frontend.

## Study workflow

1. Try the built-in sample to see the explanation, diagram and revision notes.
2. Set your study passcode, upload a PDF or image, and navigate to a slide.
3. Choose **Short notes** or **Detailed notes** and select **Explain slide**.
4. Ask follow-up questions tied to the selected slide. These go to Claude.
5. Use **Save PDF** to print the slides you explained, in source order, with both
   explanation and notes. Choose **Save as PDF** in your browser print dialog.

Uploads and study results are kept in the current browser session. Export
the results before closing or reloading the page. The frontend sends the
selected slide image to the backend on request, and the backend sends it to
the selected providers. Labels are approximate. Unreadable details are flagged
in the explanation. For PowerPoint decks, export to PDF first.
