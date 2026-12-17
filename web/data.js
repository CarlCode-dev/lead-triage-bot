// Sample leads for the dashboard layout.
// Each lead uses the SAME column names as the Google Sheet, so later we can
// swap this file for the real sheet data without touching app.js.
// `minutesAgo` is only for sample data: it keeps the times looking fresh.
// All names and companies here are made up.

const SAMPLE = [
  {
    minutesAgo: 6,
    "Name": "Marisol Reyes",
    "Email": "marisol@sweetcrumb.example",
    "Message": "Hi! We run a small bakery and need online pre-orders live before Dec 22 for the Christmas rush. Budget is around $1,200. Can you start this week?",
    "AI Category": "Hot Lead",
    "AI Urgency": 5,
    "AI Summary": "Bakery needs an online pre-order site live before Dec 22, $1,200 budget, wants to start this week.",
    "AI Suggested Reply": "Hi Marisol, thanks for reaching out! A pre-order site before Dec 22 is very doable. I can start this week. Could we do a quick 15-minute call today or tomorrow to go over your menu and pickup times?",
  },
  {
    minutesAgo: 14,
    "Name": "Rafael Duarte",
    "Email": "rafael@loopwise.example",
    "Message": "Startup founder here. We need a simple MVP dashboard for an investor demo on Jan 8. Budget $3–5k. Is that timeline realistic for you?",
    "AI Category": "Hot Lead",
    "AI Urgency": 5,
    "AI Summary": "Founder needs an MVP dashboard for an investor demo on Jan 8, $3–5k budget.",
    "AI Suggested Reply": "Hi Rafael, a Jan 8 demo is realistic if we lock the scope this week. Can you send the 3–5 screens or numbers investors must see? I'll reply with a short plan and timeline.",
  },
  {
    minutesAgo: 31,
    "Name": "Priya Raman",
    "Email": "priya@lotusgoods.example",
    "Message": "Our Shopify order confirmations stopped posting to Slack since yesterday afternoon. Your team set this up for us in October.",
    "AI Category": "Support",
    "AI Urgency": 4,
    "AI Summary": "Existing client: Shopify → Slack order alerts stopped working yesterday.",
    "AI Suggested Reply": "Hi Priya, sorry about that! I'm checking the Shopify → Slack connection now. It's usually an expired token. I'll update you within the hour.",
  },
  {
    minutesAgo: 48,
    "Name": "SEO Masters Pro",
    "Email": "deals@seo-masters-pro.example",
    "Message": "GUARANTEED #1 Google ranking in 7 days!!! Limited offer, 90% OFF, click the link now before it expires!!!",
    "AI Category": "Spam",
    "AI Urgency": 1,
    "AI Summary": "Unsolicited SEO ad with a suspicious link.",
    "AI Suggested Reply": "",
  },
  {
    minutesAgo: 72,
    "Name": "Grace Mensah",
    "Email": "grace@keystonehomes.example",
    "Message": "Real estate agency, 3 offices. We want leads from our Facebook ads to go straight into our CRM and to the right agent's phone. Ready to sign if you can go live by mid-January.",
    "AI Category": "Hot Lead",
    "AI Urgency": 5,
    "AI Summary": "Real estate agency wants Facebook ad leads routed to CRM and agents' phones, ready to sign for a mid-January launch.",
    "AI Suggested Reply": "Hi Grace, mid-January works. Routing Facebook leads to your CRM and the right agent is exactly what I build. Which CRM do you use? I can send a proposal tomorrow.",
  },
  {
    minutesAgo: 95,
    "Name": "Hannah Cruz",
    "Email": "hannah@brightpath.example",
    "Message": "The contact form on our site shows an error whenever someone uploads a file bigger than 5MB.",
    "AI Category": "Support",
    "AI Urgency": 4,
    "AI Summary": "Client's website form fails on file uploads over 5MB.",
    "AI Suggested Reply": "Hi Hannah, thanks for flagging this. It sounds like an upload size limit on the server. I'll raise it and test with a large file today, then confirm when it's fixed.",
  },
  {
    minutesAgo: 140,
    "Name": "Aiko Tanaka",
    "Email": "aiko@stillwateryoga.example",
    "Message": "I run a yoga studio and I'm interested in automatic SMS reminders before classes. What would that involve?",
    "AI Category": "Warm Lead",
    "AI Urgency": 3,
    "AI Summary": "Yoga studio owner curious about automated SMS class reminders.",
    "AI Suggested Reply": "Hi Aiko, great idea, reminders really cut no-shows! It usually connects your booking calendar to an SMS service. Which booking app do you use? I'll explain the options and rough cost.",
  },
  {
    minutesAgo: 190,
    "Name": "Ben Carter",
    "Email": "ben@carterlogistics.example",
    "Message": "Can I get a copy of the November invoice? Our accounting team needs it by Friday.",
    "AI Category": "Support",
    "AI Urgency": 3,
    "AI Summary": "Client needs a copy of the November invoice by Friday.",
    "AI Suggested Reply": "Hi Ben, of course! I'll email the November invoice to you today.",
  },
  {
    minutesAgo: 260,
    "Name": "Tomás Lindqvist",
    "Email": "tomas@fjordcraft.example",
    "Message": "Curious what you charge for a basic website chatbot. No rush, just comparing options for next year.",
    "AI Category": "Warm Lead",
    "AI Urgency": 2,
    "AI Summary": "Comparing prices for a basic website chatbot for next year, no rush.",
    "AI Suggested Reply": "Hi Tomás, thanks for asking! A basic chatbot trained on your FAQ usually takes 1–2 weeks. Happy to send a price range. What would you like it to answer?",
  },
  {
    minutesAgo: 330,
    "Name": "Prize Department",
    "Email": "noreply@win-prize-now.example",
    "Message": "Congratulations!! You have been selected to win a brand new phone. Confirm your bank details to claim.",
    "AI Category": "Spam",
    "AI Urgency": 1,
    "AI Summary": "Prize scam asking for bank details.",
    "AI Suggested Reply": "",
  },
  {
    minutesAgo: 420,
    "Name": "Daniel Okafor",
    "Email": "daniel@okaforcpa.example",
    "Message": "We're a 6-person accounting firm drowning in client intake emails. Budget for automation is approved for Q1. Could we get on a call this week?",
    "AI Category": "Hot Lead",
    "AI Urgency": 4,
    "AI Summary": "Accounting firm with approved Q1 budget wants intake emails automated, asks for a call this week.",
    "AI Suggested Reply": "Hi Daniel, happy to help your team get time back. Does Thursday or Friday afternoon work for a 20-minute call? Feel free to forward a sample intake email beforehand.",
  },
  {
    minutesAgo: 600,
    "Name": "Leo Fischer",
    "Email": "leo@greenroots.example",
    "Message": "Love your portfolio! Do you work with non-profits? Our budget is small but the timeline is flexible.",
    "AI Category": "Warm Lead",
    "AI Urgency": 2,
    "AI Summary": "Non-profit with small budget and flexible timeline asks if you take non-profit work.",
    "AI Suggested Reply": "Hi Leo, thank you! Yes, I do work with non-profits. Tell me a bit about what you'd like to automate and I'll suggest something that fits your budget.",
  },
  {
    minutesAgo: 1440 + 120,
    "Name": "Sofia Bianchi",
    "Email": "sofia@bianchi.example",
    "Message": "Just found your page. Do you have any free n8n templates I could try?",
    "AI Category": "Warm Lead",
    "AI Urgency": 1,
    "AI Summary": "Asking whether free n8n templates are available.",
    "AI Suggested Reply": "Hi Sofia, thanks for stopping by! I'm putting a few free templates on my GitHub soon. I'll send you the link when they're up.",
  },
  {
    minutesAgo: 1440 + 300,
    "Name": "Crypto Growth Team",
    "Email": "invest@moonyield.example",
    "Message": "Double your money in 48 hours with our AI crypto bot. Reply YES to get started.",
    "AI Category": "Spam",
    "AI Urgency": 1,
    "AI Summary": "Crypto investment scam.",
    "AI Suggested Reply": "",
  },
];

// Turn sample rows into the same shape the Google Sheet gives us.
function toSheetTimestamp(date) {
  // Google Forms style: 12/17/2026 9:42:10
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getMonth() + 1}/${date.getDate()}/${date.getFullYear()} ${date.getHours()}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

window.LEADS = SAMPLE.map(({ minutesAgo, ...row }, i) => {
  const submitted = new Date(Date.now() - minutesAgo * 60_000);
  const processed = new Date(submitted.getTime() + (3 + (i % 5)) * 1000);
  return {
    "Timestamp": toSheetTimestamp(submitted),
    ...row,
    "Processed At": processed.toISOString(),
  };
});

window.LEADS_SOURCE = "sample";
