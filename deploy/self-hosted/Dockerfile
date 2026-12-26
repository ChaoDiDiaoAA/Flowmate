FROM oven/bun:1.4.5 AS core
COPY locked-control.js locked-worker.js /srv/
USER 2101:2101

FROM oven/bun:1.4.5 AS bridge
RUN sed -i 's|http://deb.debian.org|https://deb.debian.org|g' /etc/apt/sources.list.d/debian.sources && apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends openssh-server && rm -f /etc/ssh/ssh_host_* && rm -rf /var/lib/apt/lists/*
RUN groupadd -g 2102 flowmate-bridge && useradd -u 2102 -g 2102 -p '*' -m -s /bin/sh flowmate-bridge && mkdir -p /run/sshd
COPY sshd_config cloud-desktop-bridge.js /srv/
USER 2102:2102
