const dns = require('node:dns');

function configureDns() {
  const configuredServers = process.env.MONGO_DNS_SERVERS;
  if (!configuredServers || !configuredServers.trim()) return;

  const servers = configuredServers.split(',').map(function cleanServer(server) {
    return server.trim();
  }).filter(function isNotEmpty(server) {
    return server.length > 0;
  });

  if (servers.length === 0) {
    throw new Error('MONGO_DNS_SERVERS must contain at least one DNS server address.');
  }

  dns.setServers(servers);
  console.log('[DNS] Using configured DNS servers for MongoDB lookups.');
}

module.exports = configureDns;
