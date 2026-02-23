/* ===================================================================
   CYBER LSP — API Integration Layer
   Amboss GraphQL + LN+ REST API v2.3
   =================================================================== */

const CyberAPI = (() => {
  // ── Endpoints ──
  const AMBOSS_GQL = 'https://api.amboss.space/graphql';
  const LNPLUS_BASE = 'https://lightningnetwork.plus/api/2';

  // ── Helpers ──

  async function gqlQuery(query, variables = {}) {
    try {
      const res = await fetch(AMBOSS_GQL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, variables }),
      });
      if (!res.ok) throw new Error(`Amboss API error: ${res.status}`);
      const json = await res.json();
      if (json.errors) throw new Error(json.errors[0].message);
      return json.data;
    } catch (err) {
      console.warn('[Amboss API]', err.message);
      return null;
    }
  }

  async function lnplusGet(path) {
    try {
      const res = await fetch(`${LNPLUS_BASE}/${path}`);
      if (!res.ok) throw new Error(`LN+ API error: ${res.status}`);
      return await res.json();
    } catch (err) {
      console.warn('[LN+ API]', err.message);
      return null;
    }
  }

  // ── Pubkey Extraction ──

  function extractPubkey(input) {
    const cleaned = input.trim();
    // Full address format: pubkey@host:port
    const atIndex = cleaned.indexOf('@');
    const candidate = atIndex > 0 ? cleaned.substring(0, atIndex) : cleaned;
    // Validate 66-char hex
    if (/^[0-9a-fA-F]{66}$/.test(candidate)) {
      return candidate;
    }
    return null;
  }

  // ── Amboss Queries ──

  async function getNodeInfoAmboss(pubkey) {
    const query = `
      query GetNode($pubkey: String!) {
        getNode(pubkey: $pubkey) {
          graph_info {
            node {
              alias
              color
              capacity
              channel_count
              updated_at
              addresses {
                addr
                network
              }
            }
            channels {
              channel_count
              capacity
            }
          }
          socials {
            info {
              email
              twitter
              website
            }
          }
        }
      }
    `;
    return await gqlQuery(query, { pubkey });
  }

  async function getMagmaOffers() {
    const query = `
      query GetMagmaOffers {
        getChannelOffers(limit: 10) {
          list {
            offer_id
            seller_pubkey
            min_size
            max_size
            fee_rate_ppm
            base_fee_msat
            min_block_length
            amboss_fee_rate
            seller_score
          }
        }
      }
    `;
    return await gqlQuery(query);
  }

  // ── LN+ Queries ──

  async function getNodeInfoLNPlus(pubkey) {
    return await lnplusGet(`get_node/pubkey=${pubkey}`);
  }

  async function getOpenSwaps(limit = 10) {
    return await lnplusGet(`get_swaps/status=pending/private=false/limit=${limit}/platform=any`);
  }

  async function getApplicableSwaps(pubkey, limit = 5) {
    // Note: this endpoint may need authentication in some cases
    return await lnplusGet(`get_swaps/status=pending/private=false/limit=${limit}/platform=any`);
  }

  // ── Combined Node Lookup ──

  async function lookupNode(pubkeyOrAddress) {
    const pubkey = extractPubkey(pubkeyOrAddress);
    if (!pubkey) {
      return { error: 'Invalid pubkey format. Expected 66-character hex string or pubkey@host:port.' };
    }

    // Fetch from both APIs concurrently
    const [ambossData, lnplusData] = await Promise.all([
      getNodeInfoAmboss(pubkey),
      getNodeInfoLNPlus(pubkey),
    ]);

    const result = {
      pubkey,
      alias: null,
      capacity: 0,
      channels: 0,
      color: '#00f0ff',
      addresses: [],
      // LN+ specific
      lnplus_rank: 0,
      lnplus_rank_name: null,
      lnplus_positive_ratings: 0,
      lnplus_negative_ratings: 0,
      lnplus_badges: [],
      lnplus_prime: false,
      lnplus_verified: false,
      // Centrality
      hubness_rank: null,
      hopness_rank: null,
      betweenness_rank: null,
      // Sources
      sources: { amboss: !!ambossData, lnplus: !!lnplusData },
    };

    // Merge Amboss data
    if (ambossData?.getNode?.graph_info?.node) {
      const n = ambossData.getNode.graph_info.node;
      result.alias = n.alias;
      result.color = n.color || '#00f0ff';
      result.capacity = parseInt(n.capacity) || 0;
      result.channels = parseInt(n.channel_count) || 0;
      if (n.addresses) {
        result.addresses = n.addresses.map(a => a.addr);
      }
    }

    // Merge LN+ data (enriches or fills gaps)
    if (lnplusData && !lnplusData.error) {
      if (!result.alias) result.alias = lnplusData.alias;
      if (!result.capacity) result.capacity = lnplusData.capacity || 0;
      if (!result.channels) result.channels = lnplusData.open_channels || 0;
      result.lnplus_rank = lnplusData.lnp_rank || 0;
      result.lnplus_rank_name = lnplusData.lnp_rank_name || null;
      result.lnplus_positive_ratings = lnplusData.lnp_positive_ratings_received || 0;
      result.lnplus_negative_ratings = lnplusData.lnp_negative_ratings_received || 0;
      result.lnplus_badges = lnplusData.lnp_badges || [];
      result.lnplus_prime = lnplusData.prime || false;
      result.lnplus_verified = lnplusData.lnp_verified_user || false;
      result.hubness_rank = lnplusData.hubness_rank;
      result.hopness_rank = lnplusData.hopness_rank;
      result.betweenness_rank = lnplusData.betweenness_rank;
      if (lnplusData.address_1 && result.addresses.length === 0) {
        result.addresses.push(lnplusData.address_1);
        if (lnplusData.address_2) result.addresses.push(lnplusData.address_2);
      }
    }

    if (!result.alias && !ambossData && !lnplusData) {
      result.error = 'Node not found on the network. Make sure your node is online and has at least one public channel.';
    }

    return result;
  }

  // ── Eligibility Check ──

  function checkEligibility(nodeData) {
    const checks = {
      naming: { pass: false, message: '', bypass: false },
      capacity: { pass: false, message: '' },
      zippo: { pass: false, message: '' },
      online: { pass: false, message: '' },
      eligible: false,
    };

    // Check 1: Cyberpunk naming scheme 💀...-Cyberpunk⚡️
    const alias = nodeData.alias || '';
    const hasSkullPrefix = alias.includes('💀');
    const hasCyberpunkSuffix = alias.includes('Cyberpunk⚡️') || alias.includes('Cyberpunk⚡');
    checks.naming.pass = hasSkullPrefix && hasCyberpunkSuffix;
    checks.naming.message = checks.naming.pass
      ? `Name matches: ${alias}`
      : `Rename your node to 💀YOUR_NAME-Cyberpunk⚡️`;

    // Check 2: Minimum capacity (0.1 BTC = 10,000,000 sats)
    const MIN_CAPACITY = 10_000_000;
    checks.capacity.pass = nodeData.capacity >= MIN_CAPACITY;
    checks.capacity.message = checks.capacity.pass
      ? `Capacity: ${formatSats(nodeData.capacity)} sats ✓`
      : `Need ${formatSats(MIN_CAPACITY)} sats (have ${formatSats(nodeData.capacity)})`;

    // Check 3: Channel with ZIPPO (we check alias in channels — simulated for now)
    // In production, this would query the node's channels via Amboss
    checks.zippo.pass = false; // Default — would need channel list
    checks.zippo.message = 'Open a channel with 💀ZIPPO-Cyberpunk⚡️ to bypass';

    // Check 4: Online status
    checks.online.pass = nodeData.addresses.length > 0 || nodeData.channels > 0;
    checks.online.message = checks.online.pass
      ? 'Node is reachable'
      : 'Node not found on network gossip';

    // Overall eligibility
    // Eligible if: (naming AND capacity) OR zippo bypass AND online
    checks.eligible = checks.online.pass && (
      (checks.naming.pass && checks.capacity.pass) || checks.zippo.pass
    );

    // Also allow if capacity is met even without naming (with warning)
    if (checks.online.pass && checks.capacity.pass && !checks.naming.pass) {
      checks.naming.bypass = true;
      checks.eligible = true; // Allow but warn
    }

    return checks;
  }

  // ── Power Level Calculation ──

  function calculatePowerLevel(nodeData) {
    let power = 0;

    // Channel count (max 30 pts)
    power += Math.min(30, (nodeData.channels || 0) * 1.5);

    // Capacity (max 25 pts) — logarithmic scale
    const btcCapacity = (nodeData.capacity || 0) / 100_000_000;
    power += Math.min(25, Math.log2(1 + btcCapacity) * 8);

    // LN+ rank (max 15 pts)
    power += Math.min(15, (nodeData.lnplus_rank || 0) * 1.5);

    // Ratings (max 10 pts)
    power += Math.min(10, (nodeData.lnplus_positive_ratings || 0) * 0.5);

    // Badges (max 10 pts)
    power += Math.min(10, (nodeData.lnplus_badges?.length || 0) * 1.2);

    // Centrality bonus (max 10 pts)
    if (nodeData.betweenness_rank && nodeData.betweenness_rank < 500) {
      power += 10;
    } else if (nodeData.betweenness_rank && nodeData.betweenness_rank < 2000) {
      power += 5;
    }

    return Math.min(100, Math.round(power));
  }

  // ── Helpers ──

  function formatSats(sats) {
    if (sats >= 100_000_000) return (sats / 100_000_000).toFixed(2) + ' BTC';
    if (sats >= 1_000_000) return (sats / 1_000_000).toFixed(1) + 'M';
    if (sats >= 1_000) return (sats / 1_000).toFixed(0) + 'k';
    return sats.toString();
  }

  function formatNumber(n) {
    return new Intl.NumberFormat().format(n);
  }

  // ── Generate Channel Plan ──

  function generateChannelPlan(nodeData, config) {
    const plan = [];
    const { amount, connections, magma, flares, firestars, zerofee } = config;

    // 1. First Cyberpunk node on the list (always)
    plan.push({
      target: '💀ZIPPO-Cyberpunk⚡️',
      pubkey: 'cyberpunk_queue_next',
      type: 'cyberpunk',
      amount: amount,
      status: 'ready',
      description: 'Next Cyberpunk node in queue',
    });

    // 2. Connections to other Cyberpunk nodes
    const cyberpunkNames = ['NEON', 'GHOST', 'AXIOM', 'ROGUE', 'CIPHER', 'VECTOR', 'PRISM', 'HAVOC', 'WRAITH'];
    for (let i = 1; i < connections && i < cyberpunkNames.length; i++) {
      plan.push({
        target: `💀${cyberpunkNames[i]}-Cyberpunk⚡️`,
        pubkey: `cyberpunk_node_${i}`,
        type: 'cyberpunk',
        amount: amount,
        status: 'ready',
        description: 'Cyberpunk network node',
      });
    }

    // 3. LN+ Ring of Fire channel
    if (connections >= 3) {
      plan.push({
        target: 'LN+ Ring Participant',
        pubkey: 'lnplus_ring_pending',
        type: 'ring',
        amount: amount,
        status: 'awaiting',
        description: 'Ring of Fire — awaiting LN+ confirmation',
      });
    }

    // 4. Magma liquidity (if selected)
    if (magma > 0) {
      plan.push({
        target: 'Magma Liquidity Seller',
        pubkey: 'magma_marketplace',
        type: 'magma',
        amount: magma,
        status: 'marketplace',
        description: 'Inbound liquidity via Amboss Magma',
      });
    }

    // 5. Flare connections
    if (flares) {
      plan.push({
        target: 'Flare Discovery Pool',
        pubkey: 'flare_opt_in',
        type: 'flare',
        amount: 0,
        status: 'opted-in',
        description: 'Reciprocal channels via Flares opt-in',
      });
    }

    return plan;
  }

  // ── Generate Batch Command ──

  function generateBatchCommand(plan) {
    const channelArgs = plan
      .filter(ch => ch.amount > 0 && ch.status === 'ready')
      .map(ch => `--node_key=${ch.pubkey} --local_amt=${ch.amount}`)
      .join(' \\\n  ');

    return `lncli batchopenchannel \\\n  --sat_per_vbyte=4 \\\n  ${channelArgs}`;
  }

  // ── Public API ──
  return {
    extractPubkey,
    lookupNode,
    checkEligibility,
    calculatePowerLevel,
    formatSats,
    formatNumber,
    generateChannelPlan,
    generateBatchCommand,
    getOpenSwaps,
    getMagmaOffers,
  };
})();
