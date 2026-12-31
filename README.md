# Hyperion

A web proxy with its own tabs, address bar and back/forward. The page is static; a Wisp server relays its traffic. The default is `wss://anura.pro/`, and `server.js` is your own relay.

## Codespaces
1. Push this folder, including `.devcontainer` and `.github`, to a GitHub repository.
2. Code > Codespaces > Create codespace on main.
3. When the terminal prints `Open:`, Ctrl+click that link.

## GitHub Pages (free, always on)
1. Settings > Pages > Source: **GitHub Actions**. Then run the `pages` workflow.
2. Open `https://<user>.github.io/<repo>/`.

`anura.pro` is a shared server run by others. It can slow down or disappear, and its operator can see which sites you visit. Press **Server** to use your own relay.

## Free (Render, no card)
Only needed if you want your own relay.

1. Push this folder to a GitHub repository.
2. On render.com, choose **New > Blueprint** and pick the repository. `render.yaml` sets up the rest.
3. Open the service's **Logs** and click the `Open:` link.

It sleeps after 15 quiet minutes and takes about a minute to wake. A free uptime monitor requesting the site every 10 minutes keeps it awake. The free plan includes 5 GB of outbound traffic a month; without a card, Render suspends the service for the rest of the month after that.

## Always on (your own VPS)
You need a Linux server with Docker, ports 80 and 443 open, and a domain name pointing at it. In this folder on the server:

    printf 'DOMAIN=proxy.example.com\nPROXY_KEY=%s\n' "$(openssl rand -hex 16)" > .env   # use your domain
    docker compose up -d --build
    docker compose logs proxy    # shows the Open: link

It restarts after crashes and reboots. To change the key, edit `.env` and run `docker compose up -d`.

## Local (Node 22 or newer)
    npm ci
    npm run build
    npm start    # prints the link
    npm test     # server self-check

## Server address
Anyone who has it can send traffic through your Codespace. To change it, delete `.key` and restart.
