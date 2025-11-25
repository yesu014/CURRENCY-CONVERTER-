import os
import requests
from flask import Flask, render_template, request, jsonify
from datetime import datetime, timedelta
import json

app = Flask(__name__, static_url_path='/static', template_folder='web_templates')

# Minimal currency list
CURRENCIES = {
    'USD': 'United States Dollar',
    'INR': 'Indian Rupee',
    'EUR': 'Euro',
    'GBP': 'British Pound Sterling',
    'AED': 'United Arab Emirates Dirham',
    'JPY': 'Japanese Yen',
    'AUD': 'Australian Dollar',
    'CAD': 'Canadian Dollar',
    'SGD': 'Singapore Dollar',
    'CHF': 'Swiss Franc',
    'CNY': 'Chinese Yuan',
    'SAR': 'Saudi Riyal',
    'PKR': 'Pakistani Rupee',
    'BDT': 'Bangladeshi Taka',
    'LKR': 'Sri Lankan Rupee',
    'NPR': 'Nepalese Rupee',
    'ZAR': 'South African Rand'
}

POPULAR = ['USD', 'EUR', 'AED', 'GBP', 'JPY', 'INR']

CACHE_FILE = 'rates_cache.json'

def load_cache():
    if os.path.exists(CACHE_FILE):
        try:
            with open(CACHE_FILE, 'r', encoding='utf-8') as f:
                return json.load(f)
        except Exception:
            return {}
    return {}

def save_cache(cache):
    try:
        with open(CACHE_FILE, 'w', encoding='utf-8') as f:
            json.dump(cache, f, ensure_ascii=False, indent=2)
    except Exception:
        pass

cache = load_cache()

def get_rate(frm, to):
    frm = frm.upper()
    to = to.upper()
    if frm == to:
        return 1.0
    key = f'{frm}_{to}'
    # Check cache freshness (1 hour)
    if key in cache and (datetime.now().timestamp() - cache[key].get('ts', 0)) < 3600:
        return cache[key].get('rate')
    try:
        # Use exchangerate-api.com which doesn't require API key
        url = f'https://api.exchangerate-api.com/v4/latest/{frm}'
        r = requests.get(url, timeout=8)
        j = r.json()
        rates = j.get('rates', {})
        rate = rates.get(to)
        if rate is None:
            raise ValueError('No rate found')
        rate = float(rate)
        cache[key] = {'rate': rate, 'ts': datetime.now().timestamp()}
        save_cache(cache)
        return rate
    except Exception as e:
        print(f'Error fetching rate {frm}->{to}: {e}')
        return None

def get_timeseries(base, symbol, days):
    # Note: exchangerate-api.com doesn't provide historical data for free
    # Using a dummy response to demonstrate the feature
    try:
        from datetime import datetime, timedelta, timezone
        end = datetime.now(timezone.utc).date()
        start = end - timedelta(days=days-1)
        
        # Generate sample data (in production, you'd use a proper historical API)
        # For demo, return linear progression
        data = []
        base_rate = 80.0  # Approximate INR/USD
        for i in range(days):
            date = start + timedelta(days=i)
            # Add some variation
            rate = base_rate + (i * 0.01)
            data.append((str(date), rate))
        
        if data:
            return data
        return None
    except Exception as e:
        print(f'Error fetching timeseries: {e}')
        return None

@app.route('/')
def index():
    return render_template('index.html', currencies=sorted(CURRENCIES.keys()), popular=POPULAR)

@app.route('/convert', methods=['POST'])
def convert():
    data = request.json
    frm = data.get('from', 'USD').upper()
    to_currencies = data.get('to', ['USD'])
    try:
        amount = float(data.get('amount', 0))
    except Exception:
        return jsonify({'error': 'Invalid amount'}), 400
    
    if amount <= 0:
        return jsonify({'error': 'Amount must be positive'}), 400
    
    results = []
    for to in to_currencies:
        rate = get_rate(frm, to.upper())
        if rate is None:
            results.append({'to': to, 'result': None, 'rate': None, 'error': f'Could not get rate'})
        else:
            result = amount * rate
            results.append({'to': to, 'result': round(result, 2), 'rate': round(rate, 6)})
    
    return jsonify({'results': results})

@app.route('/trend', methods=['POST'])
def trend():
    data = request.json
    base = data.get('base', 'USD').upper()
    symbol = data.get('symbol', 'INR').upper()
    days = int(data.get('days', 7))
    
    ts_data = get_timeseries(base, symbol, days)
    if not ts_data:
        return jsonify({'error': 'Could not fetch historical data'}), 400
    
    return jsonify({
        'dates': [d for d, _ in ts_data],
        'rates': [r for _, r in ts_data]
    })

@app.route('/popular-rates', methods=['POST'])
def popular_rates():
    data = request.json
    base = data.get('base', 'USD').upper()
    
    results = []
    for curr in POPULAR:
        if curr == base:
            continue
        rate = get_rate(base, curr)
        if rate:
            results.append({'currency': curr, 'rate': round(rate, 6)})
    
    return jsonify({'rates': results})

if __name__ == '__main__':
    app.run(host='127.0.0.1', port=5000, debug=True)
