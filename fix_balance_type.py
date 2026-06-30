path = "app/api/stripe/balance/route.ts"

with open(path, "r") as f:
    content = f.read()

old = '''    const balance = await stripe.balance.retrieve({
      stripeAccount: dj.stripe_account_id,
    });'''

new = '''    const balance = await stripe.balance.retrieve(
      undefined,
      { stripeAccount: dj.stripe_account_id }
    );'''

assert old in content, "Old balance.retrieve call not found"
content = content.replace(old, new)

with open(path, "w") as f:
    f.write(content)

print("Fixed stripe.balance.retrieve call")
print("---DONE---")
