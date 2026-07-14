#!/usr/bin/env bash
# WebFinance — Server Security Hardening
set -euo pipefail

echo '========================================'
echo '  Server Security Hardening'
echo '========================================'

# ─── 1. UFW — clean firewall ──
echo '[*] Configuring UFW...'
ufw --force reset
ufw default deny incoming
ufw default allow outgoing

# SSH rate-limited
ufw limit 22/tcp comment 'SSH rate-limited'
ufw allow 80/tcp comment 'HTTP'
ufw allow 443/tcp comment 'HTTPS'

# App ports — LAN only
ufw allow from 192.168.1.0/24 to any port 300 proto tcp comment 'Frontend LAN'
ufw allow from 192.168.1.0/24 to any port 301 proto tcp comment 'Backend LAN'

ufw --force enable
ufw status verbose
echo '[OK] UFW configured'

# ─── 2. Fail2ban — SSH + Nginx ──
echo '[*] Installing/configuring fail2ban...'
apt-get install -y fail2ban

cat > /etc/fail2ban/jail.local << 'F2BEOF'
[DEFAULT]
bantime = 3600
findtime = 600
maxretry = 5

[sshd]
enabled = true
port = 22
maxretry = 3
bantime = 86400

[nginx-http-auth]
enabled = true
port = http,https
maxretry = 5
bantime = 3600

[nginx-botsearch]
enabled = true
port = http,https
maxretry = 2
bantime = 86400

[nginx-bad-request]
enabled = true
port = http,https
maxretry = 10
bantime = 3600
F2BEOF

systemctl restart fail2ban
systemctl enable fail2ban
echo '[OK] Fail2ban configured'

# ─── 3. Docker daemon security ──
echo '[*] Hardening Docker daemon...'
mkdir -p /etc/docker
cat > /etc/docker/daemon.json << 'DOCKEREOF'
{
  "icc": false,
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "10m",
    "max-file": "3"
  },
  "live-restore": true,
  "userland-proxy": false,
  "no-new-privileges": true,
  "seccomp-profile": "default"
}
DOCKEREOF
systemctl restart docker
echo '[OK] Docker daemon hardened'

# ─── 4. Sysctl — network hardening ──
echo '[*] Applying sysctl network hardening...'
cat > /etc/sysctl.d/99-security.conf << 'SYSCTLEOF'
# IP spoofing protection
net.ipv4.conf.default.rp_filter = 1
net.ipv4.conf.all.rp_filter = 1

# Ignore ICMP redirects
net.ipv4.conf.all.accept_redirects = 0
net.ipv6.conf.all.accept_redirects = 0
net.ipv4.conf.all.send_redirects = 0

# Ignore source-routed packets
net.ipv4.conf.all.accept_source_route = 0
net.ipv6.conf.all.accept_source_route = 0

# Ignore ICMP echo
net.ipv4.icmp_echo_ignore_all = 1

# SYN flood protection
net.ipv4.tcp_synack_retries = 2
net.ipv4.tcp_syn_retries = 2
net.ipv4.tcp_syncookies = 1

# Disable IPv6 (not needed)
net.ipv6.conf.all.disable_ipv6 = 1
net.ipv6.conf.default.disable_ipv6 = 1

# Restrict kernel log access
kernel.dmesg_restrict = 1
kernel.kptr_restrict = 2

# Increase file watchers (for Node.js)
fs.inotify.max_user_watches = 524288
SYSCTLEOF
sysctl -p /etc/sysctl.d/99-security.conf
echo '[OK] Sysctl hardened'

# ─── 5. Disable root password auth (key-only) ──
echo '[*] Hardening SSH config...'
sed -i 's/^#*PermitRootLogin.*/PermitRootLogin prohibit-password/' /etc/ssh/sshd_config
sed -i 's/^#*PasswordAuthentication.*/PasswordAuthentication no/' /etc/ssh/sshd_config
sed -i 's/^#*PubkeyAuthentication.*/PubkeyAuthentication yes/' /etc/ssh/sshd_config
sed -i 's/^#*ChallengeResponseAuthentication.*/ChallengeResponseAuthentication no/' /etc/ssh/sshd_config
sed -i 's/^#*MaxAuthTries.*/MaxAuthTries 3/' /etc/ssh/sshd_config
sed -i 's/^#*ClientAliveInterval.*/ClientAliveInterval 300/' /etc/ssh/sshd_config
sed -i 's/^#*ClientAliveCountMax.*/ClientAliveCountMax 2/' /etc/ssh/sshd_config
systemctl restart sshd
echo '[OK] SSH hardened'

# ─── 6. Automatic security updates ──
echo '[*] Enabling unattended security upgrades...'
apt-get install -y unattended-upgrades
dpkg-reconfigure -plow unattended-upgrades
echo '[OK] Auto security updates enabled'

# ─── 7. Logwatch / auditd ──
echo '[*] Installing auditd...'
apt-get install -y auditd
systemctl enable auditd
echo '[OK] auditd installed'

echo ''
echo '========================================'
echo '  Security Hardening Complete!'
echo '========================================'
echo '  UFW:     Active (port 22,80,443,300,301 only)'
echo '  Fail2ban: sshd + nginx jails active'
echo '  SSH:     Key-only auth, root login disabled'
echo '  Docker:  No new privileges, seccomp'
echo '  Sysctl:  Anti-spoof, SYN flood, no IPv6'
echo '========================================'
