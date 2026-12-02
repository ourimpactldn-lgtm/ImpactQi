/* global process */
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Please enter a valid email address." });
  }

  const apiKey = process.env.MAILERLITE_API_KEY;
  const groupId = process.env.MAILERLITE_GROUP_ID || process.env.VITE_MAILERLITE_GROUP_ID;
  if (!apiKey || !groupId) {
    return res.status(503).json({ error: "Newsletter sign-up is temporarily unavailable." });
  }

  try {
    const response = await fetch("https://connect.mailerlite.com/api/subscribers", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ email, groups: [groupId], status: "active" }),
    });

    if (!response.ok) {
      console.error("MailerLite rejected a newsletter subscription", response.status);
      return res.status(502).json({ error: "Unable to subscribe right now. Please try again." });
    }

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("Newsletter subscription request failed", error?.message || "Unknown error");
    return res.status(502).json({ error: "Unable to subscribe right now. Please try again." });
  }
}
