export async function sendPush(djId: string, title: string, body: string) {
  const res = await fetch(
    "https://jcakgytavagxidemzwik.supabase.co/functions/v1/send-push",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + process.env.SUPABASE_SERVICE_ROLE_KEY,
      },
      body: JSON.stringify({ djId, title, body }),
    }
  );
  return res.json().catch(() => null);
}
