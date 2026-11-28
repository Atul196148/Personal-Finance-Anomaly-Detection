# Ledgerly – Personal Finance & Transaction Anomaly Detection

Ledgerly is a responsive personal finance dashboard built using **HTML, CSS, and Vanilla JavaScript**. It helps users review income and expenses, view transaction summaries, and understand spending patterns.

## Features

- Dashboard summary for total income, total expenses, net savings, and transaction count.
- Transaction records displayed in a single dashboard.
- CSV import for loading transaction data.
- CSV export for saving transaction records.
- Charts to visualize spending data.
- Browser-based data persistence using `localStorage`.
- Responsive layout for desktop and mobile screens.
- Transaction anomaly detection using the logic implemented in the project.

## Technology Stack

- HTML5
- CSS3
- Vanilla JavaScript
- Chart.js (charts)
- PapaParse (CSV parsing)
- Browser `localStorage`

## Project Structure

```text
Personal-Finance-Anomaly-Detection/
├── index.html       # Main webpage
├── style.css        # Styling and responsive layout
├── script.js        # Dashboard logic and interactions
├── sample.csv       # Sample transaction data
└── README.md        # Project documentation
```

## Run Locally

This is a front-end project and does not require a backend server.

1. Clone the repository:

   ```bash
   git clone https://github.com/Atul196148/Personal-Finance-Anomaly-Detection.git
   ```

2. Open the downloaded folder in Visual Studio Code.
3. Open `index.html` in a browser, or use the **Live Server** extension.
4. Use **Import CSV** to load transaction data.

## CSV Data

Use the included `sample.csv` as a starting point. Imported CSV files must follow the column names and format expected by the application.

**Privacy note:** Use sample or anonymized transaction data for demonstrations. Do not commit real bank statements or sensitive financial information to a public repository.

## Data Storage

- Transactions are stored in the browser's `localStorage`.
- Data is specific to the browser and device; it does not automatically sync across devices or users.
- Clearing browser site data may remove locally stored transactions.
- The project is not connected to a bank or financial institution.

## Deployment

The project is hosted as a static website using GitHub Pages.

- **Live demo:** https://atul196148.github.io/Personal-Finance-Anomaly-Detection/
- **GitHub repository:** https://github.com/Atul196148/Personal-Finance-Anomaly-Detection

## Future Improvements

- Add secure user authentication and cloud-based data storage.
- Extend anomaly detection with configurable rules or a trained machine learning model.
- Add monthly and category-wise downloadable reports.
- Improve CSV validation and error handling.

## Author

**Atul Kumar**  
B.Tech – Computer Science & Engineering (AI & Data Science)

---

*Developed for academic and learning purposes.*
