path = "app/dashboard/page.tsx"

with open(path, "r") as f:
    content = f.read()

if "@capacitor/browser" not in content:
    import_marker = '"use client";'
    assert import_marker in content, "Could not find 'use client' marker to anchor imports"
    new_imports = "\"use client\";\nimport { Browser } from '@capacitor/browser';\nimport { Capacitor } from '@capacitor/core';"
    content = content.replace(import_marker, new_imports, 1)
    print("Added Capacitor imports")
else:
    print("Capacitor imports already present, skipping")

old = '''                  <button
                    onClick={async () => {
                      const win = window.open("", "_blank");
                      const res = await fetch("/api/stripe/express-login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ djId }) });
                      const data = await res.json();
                      if (data.url && win) win.location = data.url;
                    }}'''

new = '''                  <button
                    onClick={async () => {
                      const res = await fetch("/api/stripe/express-login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ djId }) });
                      const data = await res.json();
                      if (!data.url) return;
                      if (Capacitor.isNativePlatform()) {
                        await Browser.open({ url: data.url });
                      } else {
                        window.open(data.url, "_blank");
                      }
                    }}'''

assert old in content, "OLD CASHOUT BLOCK NOT FOUND — file may have changed, check manually"
content = content.replace(old, new)
print("Patched cashout button handler")

with open(path, "w") as f:
    f.write(content)

print("---DONE---")
