import requests


class RealTimeCurrencyConverter:
    def __init__(self, url="https://api.exchangerate-api.com/v4/latest/USD"):
        self.url = url
        self.reload()

    def reload(self):
        self.data = requests.get(self.url).json()
        self.currencies = self.data.get("rates", {})

    def convert(self, from_currency, to_currency, amount):
        if from_currency == to_currency:
            return round(amount, 4)

        # Convert from source to USD base if needed
        if from_currency != "USD":
            amount = amount / self.currencies.get(from_currency, 1)

        amount = round(amount * self.currencies.get(to_currency, 1), 4)
        return amount

    def get_currencies(self):
        return sorted(self.currencies.keys())

    def get_date(self):
        return self.data.get("date")
