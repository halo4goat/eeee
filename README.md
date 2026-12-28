# Tab Proxy

A web proxy with its own tabs, address bar and back/forward. The page is static; a small Node server (Wisp) relays its traffic.

## Codespaces
1. Push this folder, including `.devcontainer` and `.github`, to a GitHub repository.
2. Code > Codespaces > Create codespace on main.
3. When the terminal prints `Open:`, Ctrl+click that link.

## GitHub Pages
1. Settings > Pages > Source: **GitHub Actions**. Then run the `pages` workflow.
2. Start the Codespace. In the **Ports** tab, set port 8080 to **Public**.
3. Open `https://<user>.github.io/<repo>/`, press **Server** and paste the `Server:` line from the terminal.

Pages hosts only the page, so the Codespace has to be running. Check that the port is still Public after a restart.

## Local (Node 22 or newer)
    npm ci
    npm run build
    npm start    # prints the link
    npm test     # server self-check

## Server address
Anyone who has it can send traffic through your Codespace. To change it, delete `.key` and restart.
