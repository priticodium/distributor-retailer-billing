# Deploying VedaSetu BizSuite on Oracle Cloud (Always Free)

This puts the app, its MySQL database and nightly backups on one free Oracle Cloud server, served over HTTPS. Allow about 30–45 minutes the first time.

**What it costs:** nothing, as long as you stay within Oracle's Always Free limits: up to 4 ARM CPUs, 24 GB RAM and 200 GB disk in total. Sign-up asks for a real credit or debit card to verify you; prepaid and virtual cards are refused.

---

## Part 1 — In the Oracle Cloud console (you)

### 1. Create the account
1. Sign up at <https://signup.cloud.oracle.com>.
2. Choose your **Home Region** carefully, because it can't be changed later and free ARM servers only run there. For India, pick **India West (Mumbai)** or **India South (Hyderabad)**.

### 2. Create the server
1. Go to **Menu → Compute → Instances → Create instance**.
2. **Name:** `bizsuite`.
3. **Image:** click *Change image* → **Canonical Ubuntu 24.04**.
4. **Shape:** click *Change shape* → **Ampere** → **VM.Standard.A1.Flex**, with **2 OCPUs and 12 GB memory**. This is free, and half your allowance.
   - If you see **"Out of capacity"**, try another *Availability domain* or try again later.
   - Or pick **AMD → VM.Standard.E2.1.Micro**. It's also free but small (1 GB RAM); the setup script adds swap so it still works.
5. **Networking:** keep the default new network and make sure **Assign a public IPv4 address** is on.
6. **SSH keys:** choose **Generate a key pair for me** and **Save private key**. Keep this `.key` file safe; it's the only way in.
7. Click **Create**. When the instance is *Running*, copy its **Public IP address**.

### 3. Open the web ports
1. On the instance page, click the **Subnet** link, then the **Default Security List**.
2. Click **Add Ingress Rules** and add two rules:

| Source CIDR | IP Protocol | Destination Port |
|---|---|---|
| `0.0.0.0/0` | TCP | `80` |
| `0.0.0.0/0` | TCP | `443` |

### 4. (Recommended) Stop Oracle from reclaiming the server
Oracle may stop **idle** Always Free servers on free-trial accounts. A small billing app is often idle. To prevent this, upgrade the account to **Pay As You Go** (*Billing → Upgrade*). You still pay nothing while you stay within the Always Free limits above, and you can set a budget alert at ₹0 to be safe.

---

## Part 2 — On the server

### 5. Connect with SSH (from Windows PowerShell)
Replace the key path and IP with yours:

```powershell
icacls "C:\path\to\ssh-key.key" /inheritance:r /grant:r "$($env:USERNAME):R"
```
```powershell
ssh -i "C:\path\to\ssh-key.key" ubuntu@YOUR_PUBLIC_IP
```

### 6. Install the app
Run these on the server. Use your own email; it's only used for HTTPS certificate notices.

```bash
sudo mkdir -p /var/www && sudo chown ubuntu:ubuntu /var/www
git clone -b feature/billing-reports-products https://github.com/priticodium/distributor-retailer-billing.git /var/www/bizsuite
cd /var/www/bizsuite
sudo bash deploy/oracle/setup.sh --email you@example.com
```

> The `-b feature/billing-reports-products` branch has the tested fixes and these scripts. Once it's merged into `master`, clone without `-b`.

It takes 5–10 minutes. It installs PHP 8.3, Nginx, MySQL and Node.js, creates the database with a random password, builds the app, runs the migrations and gets a free HTTPS certificate. At the end it prints your address:

- **Without a domain:** `https://<your-ip-with-dashes>.sslip.io`, for example `https://140-238-1-2.sslip.io`. [sslip.io](https://sslip.io) is a free service that points that name at your IP.
- **With your own domain:** first add a DNS **A record** pointing it to the server's IP, then run the script with `--domain billing.yourdomain.com`.

### 7. Check it works
Open the address, click **Create an account**, and set up your business. Then check:

```bash
curl -I https://YOUR-ADDRESS        # expect: HTTP/2 200 (or 302 to /login)
systemctl status bizsuite-queue     # expect: active (running)
sudo ls /var/backups/bizsuite       # a backup appears after 02:30 each night
```

---

## Part 3 — After it's live

### Send emails (password reset)
Mail is set to `log`, so password-reset emails are not sent yet. Get SMTP details from a free provider, for example Brevo, Resend or your own domain's mail host. Then edit the settings:

```bash
nano /var/www/bizsuite/.env
```
```env
MAIL_MAILER=smtp
MAIL_HOST=smtp.your-provider.com
MAIL_PORT=587
MAIL_USERNAME=...
MAIL_PASSWORD=...
MAIL_FROM_ADDRESS="billing@yourdomain.com"
```

Apply the change:

```bash
cd /var/www/bizsuite && php artisan optimize
```

### Live GSTIN lookup
Put your Appyflow key in `.env` as `GSTIN_API_KEY=...`, then run `php artisan optimize`.

### Update to the latest code
After pushing new commits to the branch the server uses:

```bash
sudo bash /var/www/bizsuite/deploy/oracle/deploy.sh
```

This script:
1. puts the site in maintenance mode;
2. pulls the code, installs dependencies and builds the frontend;
3. runs migrations and refreshes the caches;
4. brings the site back up.

### Backups
A compressed database dump is saved every night at 02:30 to `/var/backups/bizsuite`, and dumps are kept for 14 days. These backups are **on the same server**, so copy them somewhere else now and then. From Windows:

```powershell
scp -i "C:\path\to\ssh-key.key" "ubuntu@YOUR_PUBLIC_IP:/var/backups/bizsuite/*.sql.gz" .
```

The backup folder is root-only. If `scp` is refused, first copy the files to your home folder on the server with `sudo cp /var/backups/bizsuite/*.gz ~ && sudo chown ubuntu ~/*.gz`, and download from `~` instead.

### Where things are

| What | Where |
|---|---|
| App code | `/var/www/bizsuite` |
| Settings and DB password | `/var/www/bizsuite/.env` |
| App errors | `/var/www/bizsuite/storage/logs/laravel.log` |
| Web server | `/etc/nginx/sites-available/bizsuite` |
| Queue worker | `systemctl status bizsuite-queue` |
| Scheduler and backups | `/etc/cron.d/bizsuite` |

### Troubleshooting

| Symptom | Fix |
|---|---|
| Browser can't reach the site | Check step 3, the ingress rules for ports 80/443. The script opens the server's own firewall for you |
| Certificate step failed | Fix the step above, then run `sudo certbot --nginx -d YOUR-ADDRESS -m you@example.com --agree-tos --redirect` |
| Can't sign in (page reloads) | Sign-in needs HTTPS; make sure you're using the `https://` address |
| "500 Server Error" | Read the last lines with `tail -50 /var/www/bizsuite/storage/logs/laravel.log` |
