// Sends the waitlist form to Kit. Each phone has its own Kit form, whose number is the radio button's value.
const form = document.getElementById("signup"), status = document.getElementById("signup-status");
const button = form.querySelector("button");
if (/Android/i.test(navigator.userAgent)) form.elements.phone.value = "10373254";

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = form.elements.email_address.value.trim();
  const say = (text, bad) => { status.textContent = text; status.className = bad ? "bad" : ""; };
  button.disabled = true;
  say("Joining…");
  try {
    const response = await fetch(`https://app.kit.com/forms/${form.elements.phone.value}/subscriptions`, {
      method: "POST", headers: { Accept: "application/json" }, body: new URLSearchParams({ email_address: email }),
    });
    const reply = await response.json();
    if (reply.status === "quarantined" && /^https:\/\/[\w.-]+\.(kit|convertkit)\.com\//.test(reply.url)) return location.assign(reply.url); // Kit wants to check it's a person.
    if (reply.status === "success") {
      form.elements.email_address.value = "";
      say(`Almost done. Open the email sent to ${email} and tap the link to confirm.`);
    } else say(reply.errors?.messages?.join(". ") || "That didn’t work. Please try again.", true);
  } catch {
    say("Couldn’t reach the waitlist. Check your connection, or turn off your ad blocker for this page.", true);
  } finally {
    button.disabled = false;
  }
});
