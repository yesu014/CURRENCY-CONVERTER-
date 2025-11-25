// State Management
let state = {
    chart: null,
    lastConversion: null
};

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    loadThemePreference();
    prefillResults();
});

function initializeEventListeners() {
    // Conversion
    document.getElementById('convert-btn').addEventListener('click', performConversion);
    document.getElementById('popular-btn').addEventListener('click', convertPopular);
    document.getElementById('swap-btn').addEventListener('click', swap);
    
    // Trend
    document.getElementById('trend-btn').addEventListener('click', showTrend);
    
    // Calculator
    document.getElementById('calc-btn').addEventListener('click', calculateExpression);
    document.getElementById('calculator-input').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') calculateExpression();
    });
    
    // Export
    document.getElementById('export-btn').addEventListener('click', exportPopularRates);
    
    // Theme Toggle
    document.querySelectorAll('input[name="theme"]').forEach(radio => {
        radio.addEventListener('change', (e) => {
            setTheme(e.target.value);
        });
    });
    
    // Amount field Enter key
    document.getElementById('amount').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') performConversion();
    });
}

// Conversion Functions
async function performConversion() {
    const amount = parseFloat(document.getElementById('amount').value);
    const from = document.getElementById('from-currency').value;
    const to = getSelectedCurrencies();
    
    if (!amount || amount <= 0) {
        showError('Please enter a valid amount');
        return;
    }
    
    if (to.length === 0) {
        showError('Please select at least one target currency');
        return;
    }
    
    showLoading(true);
    
    try {
        const response = await fetch('/convert', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ from, to, amount })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            displayResults(data.results, amount, from);
            state.lastConversion = { from, to, amount, timestamp: new Date() };
        } else {
            showError(data.error || 'Conversion failed');
        }
    } catch (error) {
        showError('Network error: ' + error.message);
    } finally {
        showLoading(false);
    }
}

async function convertPopular() {
    const checkboxes = document.querySelectorAll('.to-currency');
    
    // Clear all selections
    checkboxes.forEach(cb => cb.checked = false);
    
    // Select popular currencies (from HTML)
    const popular = ['USD', 'EUR', 'AED', 'GBP', 'JPY', 'INR'];
    checkboxes.forEach(cb => {
        if (popular.includes(cb.value)) {
            cb.checked = true;
        }
    });
    
    performConversion();
}

function swap() {
    const from = document.getElementById('from-currency').value;
    const selected = getSelectedCurrencies();
    
    if (selected.length === 0) return;
    
    const firstSelected = selected[0];
    
    // Set new 'from'
    document.getElementById('from-currency').value = firstSelected;
    
    // Clear and set new 'to'
    document.querySelectorAll('.to-currency').forEach(cb => cb.checked = false);
    document.querySelector(`.to-currency[value="${from}"]`)?.click();
}

function getSelectedCurrencies() {
    const checkboxes = document.querySelectorAll('.to-currency:checked');
    return Array.from(checkboxes).map(cb => cb.value);
}

function displayResults(results, amount, from) {
    const resultsSection = document.getElementById('results');
    const resultsList = document.getElementById('results-list');
    
    resultsList.innerHTML = '';
    
    results.forEach(item => {
        if (item.error) {
            const div = document.createElement('div');
            div.className = 'result-item';
            div.innerHTML = `
                <div>
                    <strong>${item.to}</strong>
                    <div class="error-message">${item.error}</div>
                </div>
            `;
            resultsList.appendChild(div);
        } else {
            const div = document.createElement('div');
            div.className = 'result-item';
            div.innerHTML = `
                <div>
                    <strong>${item.to}</strong>
                    <div class="result-rate">Rate: ${item.rate}</div>
                </div>
                <div class="result-value">${item.result.toLocaleString()}</div>
            `;
            resultsList.appendChild(div);
        }
    });
    
    resultsSection.classList.remove('hidden');
}

// Trend Functions
async function showTrend() {
    const base = document.getElementById('from-currency').value;
    const symbol = document.getElementById('trend-symbol').value;
    const days = parseInt(document.getElementById('trend-days').value);
    
    showLoading(true);
    
    try {
        const response = await fetch('/trend', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ base, symbol, days })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            drawChart(data.dates, data.rates, base, symbol);
            document.getElementById('chart-container').classList.remove('hidden');
            document.getElementById('chart-message').style.display = 'none';
        } else {
            showError(data.error || 'Could not fetch trend data');
        }
    } catch (error) {
        showError('Network error: ' + error.message);
    } finally {
        showLoading(false);
    }
}

function drawChart(dates, rates, base, symbol) {
    const canvas = document.getElementById('trendChart');
    const ctx = canvas.getContext('2d');
    
    if (state.chart) {
        state.chart.destroy();
    }
    
    state.chart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: dates,
            datasets: [{
                label: `${symbol} vs ${base}`,
                data: rates,
                borderColor: '#00d4ff',
                backgroundColor: 'rgba(0, 212, 255, 0.1)',
                borderWidth: 2,
                tension: 0.3,
                fill: true,
                pointRadius: 4,
                pointBackgroundColor: '#6dd5fa',
                pointBorderColor: '#fff',
                pointBorderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    display: true,
                    labels: {
                        color: '#e6f7ff',
                        font: { size: 12 }
                    }
                },
                title: {
                    display: true,
                    text: `Historical Exchange Rate: ${symbol} vs ${base}`,
                    color: '#00d4ff'
                }
            },
            scales: {
                y: {
                    ticks: { color: '#e6f7ff' },
                    grid: { color: 'rgba(255, 255, 255, 0.1)' }
                },
                x: {
                    ticks: { color: '#e6f7ff' },
                    grid: { color: 'rgba(255, 255, 255, 0.1)' }
                }
            }
        }
    });
}

// Calculator
function calculateExpression() {
    const input = document.getElementById('calculator-input').value.trim();
    const result = document.getElementById('calc-result');
    
    if (!input) {
        result.textContent = '';
        return;
    }
    
    // Validate input: only allow digits, operators, parentheses, decimal point
    if (!/^[\d\.\+\-\*\/\(\)\s%]+$/.test(input)) {
        result.textContent = 'Invalid expression';
        result.style.color = '#ff6b6b';
        return;
    }
    
    try {
        // Replace % with /100 for percentage
        const sanitized = input.replace(/%/g, '/100');
        const answer = Function('"use strict"; return (' + sanitized + ')')();
        result.textContent = `Result: ${answer}`;
        result.style.color = '#51cf66';
    } catch (error) {
        result.textContent = 'Error: ' + error.message;
        result.style.color = '#ff6b6b';
    }
}

// Export
async function exportPopularRates() {
    const base = document.getElementById('from-currency').value;
    
    try {
        const response = await fetch('/popular-rates', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ base })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            downloadCSV(data.rates, base);
        } else {
            showError('Failed to export rates');
        }
    } catch (error) {
        showError('Network error: ' + error.message);
    }
}

function downloadCSV(rates, base) {
    let csv = 'currency,rate\n';
    rates.forEach(r => {
        csv += `${r.currency},${r.rate}\n`;
    });
    
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `popular_rates_${base}_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
}

// Theme
function setTheme(theme) {
    const body = document.body;
    
    if (theme === 'dark') {
        body.classList.remove('light-theme');
        localStorage.setItem('theme', 'dark');
    } else {
        body.classList.add('light-theme');
        localStorage.setItem('theme', 'light');
    }
    
    // Redraw chart if exists with new theme colors
    if (state.chart) {
        state.chart.destroy();
        state.chart = null;
        showTrend();
    }
}

function loadThemePreference() {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    const radioButton = document.querySelector(`input[name="theme"][value="${savedTheme}"]`);
    if (radioButton) {
        radioButton.checked = true;
        setTheme(savedTheme);
    }
}

// Utility Functions
function showLoading(show) {
    const loading = document.getElementById('loading');
    if (show) {
        loading.classList.remove('hidden');
    } else {
        loading.classList.add('hidden');
    }
}

function showError(message) {
    const resultsSection = document.getElementById('results');
    const resultsList = document.getElementById('results-list');
    
    resultsList.innerHTML = `<div class="error-message" style="padding: 15px; text-align: center; width: 100%;">${message}</div>`;
    resultsSection.classList.remove('hidden');
}

function prefillResults() {
    // Auto-populate some results on page load with default values
    const defaultAmount = 100;
    const defaultFrom = 'USD';
    const defaultTo = ['INR', 'EUR', 'GBP'];
    
    // Set UI values
    document.getElementById('amount').value = defaultAmount;
    document.getElementById('from-currency').value = defaultFrom;
    document.querySelectorAll('.to-currency').forEach(cb => {
        cb.checked = defaultTo.includes(cb.value);
    });
}

// -------------------------
// Voice Input (Web Speech)
// -------------------------
function isSpeechSupported() {
    return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}

function startVoiceRecognition() {
    const voiceDisplay = document.getElementById('voice-recognized');
    if (!isSpeechSupported()) {
        voiceDisplay.textContent = 'Voice input not supported by this browser.';
        return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recog = new SpeechRecognition();
    recog.lang = 'en-US';
    recog.interimResults = false;
    recog.maxAlternatives = 1;

    voiceDisplay.textContent = 'Listening...';
    document.getElementById('voice-btn').disabled = true;

    recog.onresult = (event) => {
        const text = event.results[0][0].transcript;
        voiceDisplay.textContent = `Recognized: "${text}"`;
        handleRecognizedSpeech(text);
    };

    recog.onerror = (e) => {
        voiceDisplay.textContent = 'Voice recognition error: ' + (e.error || e.message || 'unknown');
    };

    recog.onend = () => {
        document.getElementById('voice-btn').disabled = false;
    };

    try {
        recog.start();
    } catch (e) {
        voiceDisplay.textContent = 'Voice recognition failed to start.';
        document.getElementById('voice-btn').disabled = false;
    }
}

function handleRecognizedSpeech(text) {
    // Parse numeric amount
    const numMatch = text.match(/(\d+[\d,.]*(?:\.\d+)?)/);
    if (numMatch) {
        // remove commas
        const amt = numMatch[0].replace(/,/g, '');
        const parsed = parseFloat(amt);
        if (!isNaN(parsed)) document.getElementById('amount').value = parsed;
    }

    // Lowercase for matching
    const lower = text.toLowerCase();

    // Common currency name -> code map
    const nameMap = {
        'rupee': 'INR', 'rupees': 'INR', 'indian rupee': 'INR',
        'dollar': 'USD', 'dollars': 'USD', 'us dollar': 'USD',
        'euro': 'EUR', 'euros': 'EUR',
        'pound': 'GBP', 'pounds': 'GBP', 'british pound': 'GBP',
        'yen': 'JPY', 'yens': 'JPY',
        'dirham': 'AED', 'dirhams': 'AED'
    };

    // Check for explicit currency codes (USD, INR etc.)
    const allCodes = Array.from(document.querySelectorAll('#from-currency option')).map(o=>o.value);
    const foundCodes = new Set();
    allCodes.forEach(code => {
        if (lower.includes(code.toLowerCase())) foundCodes.add(code);
    });

    // Check for names
    Object.keys(nameMap).forEach(name => { if (lower.includes(name)) foundCodes.add(nameMap[name]); });

    // If we found at least one code, set the first as 'from'
    const codes = Array.from(foundCodes);
    if (codes.length > 0) {
        document.getElementById('from-currency').value = codes[0];
    }

    // For 'to' currencies, select any found apart from 'from'
    const fromVal = document.getElementById('from-currency').value;
    document.querySelectorAll('.to-currency').forEach(cb => cb.checked = false);
    codes.forEach(c => {
        if (c !== fromVal) {
            const el = document.querySelector(`.to-currency[value="${c}"]`);
            if (el) el.checked = true;
        }
    });

    // If no target currencies were found, default popular ones
    const anyChecked = document.querySelectorAll('.to-currency:checked').length > 0;
    if (!anyChecked) {
        ['INR','EUR','GBP'].forEach(code => {
            const el = document.querySelector(`.to-currency[value="${code}"]`);
            if (el) el.checked = true;
        });
    }

    // Trigger conversion automatically
    performConversion();
}

// Hook voice button
document.addEventListener('DOMContentLoaded', ()=>{
    const vbtn = document.getElementById('voice-btn');
    if (vbtn) {
        vbtn.addEventListener('click', (e)=>{ e.preventDefault(); startVoiceRecognition(); });
    }
});
