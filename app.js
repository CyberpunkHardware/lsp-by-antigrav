/* ===================================================================
   CYBER LSP — Main Application Controller
   Step navigation, DOM management, event handling
   =================================================================== */

// ── State ──
const state = {
    currentStep: 1,
    nodeData: null,
    eligibility: null,
    config: {
        amount: 500000,
        connections: 3,
        magma: 0,
        zerofee: true,
        flares: true,
        firestars: true,
    },
    channelPlan: null,
    selectedCrews: new Set(['cyberpunk']),
    referralPubkey: null,
};

// ── Init ──
document.addEventListener('DOMContentLoaded', () => {
    // Init visual effects
    CyberNetwork.initMatrixRain();
    CyberNetwork.initNetworkGraph();

    // Load hero stats
    updateHeroStats();

    // Check for referral param
    const params = new URLSearchParams(window.location.search);
    if (params.get('ref')) {
        state.referralPubkey = params.get('ref');
        showToast(`Referred by node: ${state.referralPubkey.slice(0, 12)}...`, 'info');
    }

    // Restore session if exists
    const saved = localStorage.getItem('cyberlsp_session');
    if (saved) {
        try {
            const session = JSON.parse(saved);
            if (session.nodeData) {
                state.nodeData = session.nodeData;
                const nodeInput = document.getElementById('node-input');
                if (nodeInput) nodeInput.value = session.nodeData.pubkey || '';
            }
        } catch (e) { /* ignore */ }
    }

    // Init Fire Star canvas on step 6
    // Deferred until step is visible

    // Update slider displays
    updateSlider('amount');
    updateSlider('connections');
    updateSlider('magma');

    // Pre-select cyberpunk crew
    const cyberpunkCard = document.querySelector('[onclick*="cyberpunk"]');
    if (cyberpunkCard) cyberpunkCard.classList.add('selected');
});

// ── Hero Stats ──
function updateHeroStats() {
    const stats = CyberNetwork.getNetworkStats();
    animateCounter('stat-nodes', stats.nodes);
    document.getElementById('stat-capacity').textContent = stats.capacity;
    animateCounter('stat-channels', stats.channels);
    animateCounter('stat-firestars', stats.firestars);
}

function animateCounter(id, target) {
    const el = document.getElementById(id);
    if (!el) return;
    let current = 0;
    const step = Math.ceil(target / 30);
    const interval = setInterval(() => {
        current += step;
        if (current >= target) {
            current = target;
            clearInterval(interval);
        }
        el.textContent = current;
    }, 40);
}

// ── Navigation ──
function scrollToWizard() {
    document.getElementById('wizard').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function resetWizard() {
    goToStep(1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function goToStep(step) {
    // Validate step
    if (step < 1 || step > 6) return;

    // Update state
    const prevStep = state.currentStep;
    state.currentStep = step;

    // Hide all panels, show target
    document.querySelectorAll('.step-panel').forEach(panel => panel.classList.remove('active'));
    const targetPanel = document.getElementById(`step-${step}`);
    if (targetPanel) targetPanel.classList.add('active');

    // Update step indicators
    document.querySelectorAll('.step-dot').forEach(dot => {
        const dotStep = parseInt(dot.dataset.step);
        dot.classList.remove('active', 'completed');
        if (dotStep === step) dot.classList.add('active');
        else if (dotStep < step) dot.classList.add('completed');
    });

    // Update step lines
    const lines = document.querySelectorAll('.step-line');
    lines.forEach((line, i) => {
        if (i < step - 1) line.classList.add('active');
        else line.classList.remove('active');
    });

    // Step-specific initialization
    if (step === 6) {
        initGridView();
        CyberNetwork.drawFireStar('firestar-canvas');
    }

    // Scroll to wizard top
    if (prevStep !== step) {
        document.getElementById('wizard').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}

// ── Step 1: Scan ──
async function startScan() {
    const input = document.getElementById('node-input');
    const hint = document.getElementById('node-input-hint');
    const btn = document.getElementById('btn-scan');
    const value = input.value.trim();

    if (!value) {
        input.classList.add('error');
        hint.textContent = 'Please enter a node pubkey or address';
        hint.className = 'input-hint error';
        return;
    }

    // Validate pubkey format
    const pubkey = CyberAPI.extractPubkey(value);
    if (!pubkey) {
        input.classList.add('error');
        hint.textContent = 'Invalid format. Expected 66-character hex or pubkey@host:port';
        hint.className = 'input-hint error';
        return;
    }

    // Clear errors
    input.classList.remove('error');
    input.classList.add('success');
    hint.textContent = `Scanning ${pubkey.slice(0, 12)}...`;
    hint.className = 'input-hint success';

    // Disable button during scan
    btn.disabled = true;
    btn.innerHTML = '⟳ Scanning...';

    // Move to step 2 with loading state
    goToStep(2);
    showScanLoading();

    // Fetch node data
    const nodeData = await CyberAPI.lookupNode(value);

    if (nodeData.error) {
        showToast(nodeData.error, 'error');
        // Stay on step 2 but show error
        displayScanError(nodeData.error);
        btn.disabled = false;
        btn.innerHTML = '🔍 Scan Node';
        return;
    }

    // Store state
    state.nodeData = nodeData;
    saveSession();

    // Run eligibility checks
    state.eligibility = CyberAPI.checkEligibility(nodeData);
    const powerLevel = CyberAPI.calculatePowerLevel(nodeData);

    // Display results
    displayScanResults(nodeData, state.eligibility, powerLevel);

    // Re-enable button
    btn.disabled = false;
    btn.innerHTML = '🔍 Scan Node';
}

function showScanLoading() {
    document.getElementById('scan-alias').textContent = 'Scanning Network...';
    document.getElementById('scan-pubkey').textContent = 'Querying Amboss + LN+...';
    document.getElementById('scan-channels').textContent = '⟳';
    document.getElementById('scan-capacity').textContent = '⟳';
    document.getElementById('scan-rank').textContent = '⟳';
    document.getElementById('scan-power').textContent = '⟳';

    // Reset eligibility icons
    ['check-name-icon', 'check-capacity-icon', 'check-zippo-icon', 'check-online-icon'].forEach(id => {
        const el = document.getElementById(id);
        el.className = 'check-icon pending';
        el.textContent = '⟳';
    });
}

function displayScanError(message) {
    document.getElementById('scan-alias').textContent = 'Node Not Found';
    document.getElementById('scan-pubkey').textContent = message;
    document.getElementById('scan-channels').textContent = '—';
    document.getElementById('scan-capacity').textContent = '—';
    document.getElementById('scan-rank').textContent = '—';
    document.getElementById('scan-power').textContent = '—';
}

function displayScanResults(nodeData, eligibility, powerLevel) {
    // Node info
    document.getElementById('scan-alias').textContent = nodeData.alias || 'Unknown Node';
    document.getElementById('scan-pubkey').textContent = nodeData.pubkey;
    document.getElementById('scan-channels').textContent = CyberAPI.formatNumber(nodeData.channels);
    document.getElementById('scan-capacity').textContent = CyberAPI.formatSats(nodeData.capacity);
    document.getElementById('scan-rank').textContent = nodeData.lnplus_rank ? `#${nodeData.lnplus_rank}` : '—';
    document.getElementById('scan-power').textContent = powerLevel;

    // Power level bar
    const powerBar = document.getElementById('power-bar');
    const powerText = document.getElementById('power-val-text');
    setTimeout(() => {
        powerBar.style.width = `${powerLevel}%`;
        powerText.textContent = `${powerLevel} / 100`;
    }, 300);

    // Eligibility checks
    updateCheckIcon('check-name', eligibility.naming.pass, eligibility.naming.message, eligibility.naming.bypass ? 'warn' : null);
    updateCheckIcon('check-capacity', eligibility.capacity.pass, eligibility.capacity.message);
    updateCheckIcon('check-zippo', eligibility.zippo.pass, eligibility.zippo.message);
    updateCheckIcon('check-online', eligibility.online.pass, eligibility.online.message);

    // Enable/disable continue button
    const btnConfigure = document.getElementById('btn-configure');
    btnConfigure.disabled = !eligibility.eligible;

    if (eligibility.eligible) {
        showToast('✓ Node is eligible! Configure your deployment.', 'success');
    } else {
        showToast('✗ Node does not meet eligibility requirements.', 'error');
    }
}

function updateCheckIcon(prefix, pass, message, override) {
    const icon = document.getElementById(`${prefix}-icon`);
    const text = document.getElementById(`${prefix}-text`);

    if (override === 'warn') {
        icon.className = 'check-icon warn';
        icon.textContent = '⚠';
        text.textContent = message + ' (naming recommended)';
    } else if (pass) {
        icon.className = 'check-icon pass';
        icon.textContent = '✓';
        text.textContent = message;
    } else {
        icon.className = 'check-icon fail';
        icon.textContent = '✗';
        text.textContent = message;
    }
}

// ── Step 3: Sliders ──
function updateSlider(type) {
    const slider = document.getElementById(`slider-${type}`);
    if (!slider) return;
    const val = parseInt(slider.value);

    switch (type) {
        case 'amount':
            state.config.amount = val;
            document.getElementById('amount-value').textContent = CyberAPI.formatSats(val);
            break;
        case 'connections':
            state.config.connections = val;
            document.getElementById('connections-value').textContent = val;
            break;
        case 'magma':
            state.config.magma = val;
            document.getElementById('magma-value').textContent = val > 0 ? CyberAPI.formatSats(val) : '0 sats';
            break;
    }

    // Update summary
    updateDeploymentSummary();

    // Update slider fill visual (gradient up to thumb position)
    const pct = ((val - slider.min) / (slider.max - slider.min)) * 100;
    slider.style.background = `linear-gradient(90deg, var(--neon-cyan) 0%, var(--neon-purple) ${pct}%, var(--bg-deep) ${pct}%)`;
}

function updateDeploymentSummary() {
    const total = state.config.amount * state.config.connections;
    document.getElementById('summary-total').textContent = CyberAPI.formatSats(total);
    document.getElementById('summary-channels').textContent = state.config.connections;
    document.getElementById('summary-magma').textContent = state.config.magma > 0 ? CyberAPI.formatSats(state.config.magma) : '0';
}

// ── Step 4: Generate Plan ──
async function generatePlan() {
    // Gather options
    state.config.zerofee = document.getElementById('opt-zerofee').checked;
    state.config.flares = document.getElementById('opt-flares').checked;
    state.config.firestars = document.getElementById('opt-firestars').checked;

    goToStep(4);

    // Generate channel plan
    const plan = CyberAPI.generateChannelPlan(state.nodeData, state.config);
    state.channelPlan = plan;

    // Render plan table
    const tbody = document.getElementById('channel-plan-body');
    tbody.innerHTML = '';

    plan.forEach((ch, i) => {
        const statusClass = ch.status === 'ready' ? 'online'
            : ch.status === 'awaiting' ? 'pending'
                : ch.status === 'opted-in' ? 'queued'
                    : 'pending';

        const typeClass = ch.type === 'cyberpunk' ? 'badge-cyberpunk'
            : ch.type === 'ring' ? 'badge-ring'
                : ch.type === 'magma' ? 'badge-magma'
                    : 'badge-flare';

        const row = document.createElement('tr');
        row.innerHTML = `
      <td>${i + 1}</td>
      <td>
        <div style="font-family:var(--font-body);font-weight:600;color:var(--text-primary);">${ch.target}</div>
        <div style="font-size:0.7rem;color:var(--text-muted);margin-top:2px;">${ch.description}</div>
      </td>
      <td><span class="channel-type-badge ${typeClass}">${ch.type}</span></td>
      <td>${ch.amount > 0 ? CyberAPI.formatSats(ch.amount) : '—'}</td>
      <td><span class="status-badge ${statusClass}"><span class="status-dot"></span> ${ch.status}</span></td>
    `;
        tbody.appendChild(row);
    });

    // Generate batch command
    const cmd = CyberAPI.generateBatchCommand(plan);
    document.getElementById('batch-command').textContent = cmd;

    // Fetch LN+ rings
    loadRingSwaps();
}

async function loadRingSwaps() {
    const ringInfo = document.getElementById('ring-info');
    const ringSwaps = document.getElementById('ring-swaps');
    ringInfo.textContent = 'Searching LN+ for applicable Ring of Fire swaps...';

    const swaps = await CyberAPI.getOpenSwaps(5);

    if (!swaps || swaps.error || !swaps.swaps || swaps.swaps.length === 0) {
        ringInfo.textContent = 'No open rings available right now. We\'ll create one for you!';
        ringSwaps.innerHTML = `
      <div class="mt-md" style="padding:var(--space-md);background:var(--bg-deep);border-radius:var(--radius-md);border:1px solid var(--border-dim);">
        <span class="text-cyan text-mono" style="font-size:0.85rem;">New ring will be created for Cyberpunk nodes</span>
      </div>
    `;
        return;
    }

    ringInfo.textContent = `Found ${swaps.swaps.length} open rings on LN+:`;
    ringSwaps.innerHTML = '';

    swaps.swaps.slice(0, 3).forEach(swap => {
        const div = document.createElement('div');
        div.style.cssText = 'padding:var(--space-md);background:var(--bg-deep);border-radius:var(--radius-md);border:1px solid var(--border-dim);margin-bottom:var(--space-sm);';
        div.innerHTML = `
      <div class="flex-between">
        <span class="text-mono" style="font-size:0.85rem;">${swap.name || `Ring #${swap.id}`}</span>
        <span class="status-badge pending"><span class="status-dot"></span> ${swap.participant_count || '?'}/${swap.total_participants || '?'}</span>
      </div>
      <div class="mt-sm text-muted" style="font-size:0.8rem;">
        Capacity: ${CyberAPI.formatSats((swap.capacity || 0) * 100000000)} • Type: ${swap.swap_type || 'Ring'}
      </div>
    `;
        ringSwaps.appendChild(div);
    });
}

// ── Step 4: Actions ──
function copyCommand() {
    const cmd = document.getElementById('batch-command').textContent;
    navigator.clipboard.writeText(cmd).then(() => {
        showToast('Batch command copied to clipboard!', 'success');
    }).catch(() => {
        // Fallback
        selectText('batch-command');
        showToast('Select and copy the command manually.', 'info');
    });
}

function confirmDeploy() {
    showToast('🚀 Transaction confirmed! Moving to the Nexus...', 'success');
    goToStep(5);
    initNexusView();
}

// ── Step 5: Nexus ──
function initNexusView() {
    // Set referral URL
    const pubkey = state.nodeData?.pubkey || 'your_pubkey';
    const referralUrl = `${window.location.origin}${window.location.pathname}?ref=${pubkey.slice(0, 20)}`;
    document.getElementById('referral-url').textContent = referralUrl;

    // Simulate pending channel monitor
    updatePendingChannels();
}

function updatePendingChannels() {
    const container = document.getElementById('pending-channels');
    if (!state.channelPlan) return;

    const readyChannels = state.channelPlan.filter(ch => ch.status === 'ready');
    container.innerHTML = '';

    readyChannels.forEach(ch => {
        const div = document.createElement('div');
        div.className = 'flex-between mb-md';
        div.style.cssText = 'padding:var(--space-sm) 0;border-bottom:1px solid var(--border-dim);';
        const confirmations = Math.floor(Math.random() * 6);
        const statusText = confirmations >= 3 ? 'Confirmed' : `${confirmations}/3 conf`;
        const statusClass = confirmations >= 3 ? 'online' : 'pending';
        div.innerHTML = `
      <span class="text-mono" style="font-size:0.8rem;">${ch.target}</span>
      <span class="status-badge ${statusClass}"><span class="status-dot"></span> ${statusText}</span>
    `;
        container.appendChild(div);
    });
}

function toggleCrew(card, crewId) {
    card.classList.toggle('selected');
    if (state.selectedCrews.has(crewId)) {
        state.selectedCrews.delete(crewId);
    } else {
        state.selectedCrews.add(crewId);
        showToast(`Joined ${crewId.toUpperCase()} crew! 🏴`, 'success');
    }
}

function copyReferral() {
    const url = document.getElementById('referral-url').textContent;
    navigator.clipboard.writeText(url).then(() => {
        showToast('Referral link copied! Share it to grow the network. 📡', 'success');
    }).catch(() => {
        showToast('Copy the referral URL manually.', 'info');
    });
}

function shareTwitter() {
    const pubkey = state.nodeData?.pubkey || '';
    const alias = state.nodeData?.alias || 'my node';
    const text = `⚡💀 Just jacked into the Cyberpunk Lightning Network!\n\nNode: ${alias}\nFire Star topology • Batched channel opens • Zero base fee\n\nJoin the network: ${window.location.origin}${window.location.pathname}?ref=${pubkey.slice(0, 16)}\n\n#Bitcoin #LightningNetwork #CyberLSP`;
    window.open(`https://x.com/intent/tweet?text=${encodeURIComponent(text)}`, '_blank');
}

function shareNostr() {
    const pubkey = state.nodeData?.pubkey || '';
    const alias = state.nodeData?.alias || 'my node';
    const text = `⚡💀 Cyberpunk Lightning Network\n\nNode: ${alias}\nPubkey: ${pubkey}\n\nJoin: ${window.location.origin}${window.location.pathname}?ref=${pubkey.slice(0, 16)}\n\n#Bitcoin #Lightning #CyberLSP`;
    // Open nostr: URI or fallback
    window.open(`https://snort.social/new?text=${encodeURIComponent(text)}`, '_blank');
}

// ── Step 6: Grid ──
function initGridView() {
    if (!state.nodeData) return;

    document.getElementById('grid-alias').textContent = state.nodeData.alias || 'Unknown';
    const powerLevel = CyberAPI.calculatePowerLevel(state.nodeData);
    const powerBar = document.getElementById('grid-power-bar');
    const powerVal = document.getElementById('grid-power-val');

    setTimeout(() => {
        powerBar.style.width = `${powerLevel}%`;
        powerVal.textContent = powerLevel;
    }, 500);

    // Queue position (simulated)
    const queuePos = Math.floor(Math.random() * 10) + 1;
    document.getElementById('queue-position').textContent = `#${queuePos}`;
    document.getElementById('queue-wait').textContent = `~${queuePos * 2} hours`;

    // Fire Star nodes display
    const fsNodes = document.getElementById('firestar-nodes');
    fsNodes.innerHTML = `
    <div class="text-mono text-center" style="font-size:0.75rem;color:var(--text-secondary);">
      <span class="text-green">● YOU</span> •
      <span class="text-cyan">● 💀NEXT-A</span> •
      <span class="text-cyan">● 💀NEXT-B</span> •
      <span class="text-cyan">● 💀NEXT-C</span> •
      <span class="text-cyan">● 💀NEXT-D</span>
    </div>
  `;
}

// ── Toast System ──
function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(80px)';
        toast.style.transition = 'all 0.4s ease';
        setTimeout(() => toast.remove(), 400);
    }, 4000);
}

// ── Utility ──
function selectText(elementId) {
    const el = document.getElementById(elementId);
    if (!el) return;
    const range = document.createRange();
    range.selectNodeContents(el);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
}

function saveSession() {
    try {
        localStorage.setItem('cyberlsp_session', JSON.stringify({
            nodeData: state.nodeData,
            timestamp: Date.now(),
        }));
    } catch (e) { /* ignore */ }
}
