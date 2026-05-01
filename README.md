# Legacy Diagnostic Suite (LDS)

LDS is a high-performance, multi-engine technical support environment designed for real-time infrastructure monitoring and automated issue remediation. It bridges low-level system metrics with high-level AI intelligence to provide an integrated diagnostic experience.

## 🚀 Key Features

-   **Intelligence-Driven Analysis**: Integrated Gemini AI for real-time natural language explanation of complex error patterns and log failures.
-   **Multi-Language Diagnostic Core**: 
    -   **C++ Engine**: High-precision native telemetry for hardware metrics (CPU Load, Memory Matrix).
    -   **Perl Regex Engine**: Advanced pattern matching for fast, historical log investigation.
    -   **Node.js Pipeline**: Integrated runtime metrics and event-driven diagnostic broadcasts.
-   **Real-Time Threshold Monitoring**: Intelligent backend sentinel that monitors error density and triggers instant visual alerts when system stability is compromised.
-   **Custom Data Intake**: Secure drag-and-drop log upload system for ad-hoc analysis of external infrastructure records.
-   **Persistent Telemetry Vault**: Robust SQLite-backed storage for historical diagnostic records and AI insights.

## 🛠 Technical Stack

-   **Frontend**: React 18, Vite, Tailwind CSS, Framer Motion (State-of-the-art "High Density" UI).
-   **Backend**: Node.js (Express), SQLite (`better-sqlite3`), Multer (File Handling).
-   **AI Integrity**: Google Gemini SDK (Flash-series) for generative diagnostic explanations.
-   **Runtime Security**: Hardened `child_process` management using `execFile` to mitigate shell injection risks.

## 📦 Getting Started

### Prerequisites

-   Node.js (LTS recommended)
-   G++ Compiler (Required for native telemetry compilation)
-   Perl (Required for log analysis engine)

### Installation

1.  **Clone the environment**:
    ```bash
    git clone <repository-url>
    cd lds-diagnostic-suite
    ```

2.  **Install dependencies**:
    ```bash
    npm install
    ```

3.  **Configure Environment**:
    Create a `.env` file based on `.env.example` and provide your `GEMINI_API_KEY`.

4.  **Launch the suite**:
    ```bash
    npm run dev
    ```

## 🔒 Security Posture

The Legacy Diagnostic Suite prioritizes infrastructure safety:
-   **Argument Segregation**: No user input is directly passed to system shells.
-   **Immutable Paths**: All legacy binaries are managed through absolute path resolution.
-   **Encapsulated Runtime**: The suite operates as a middle-tier between hardware metrics and the presentation layer, ensuring minimal attack surface.

## 📊 UI Philosophy

The interface follows a **Mission Control** aesthetic, emphasizing high data density without compromising clarity. It subverts traditional "white-label" dashboarding in favor of a technical-first, low-latency visual language.

---
*Developed for advanced infrastructure diagnostic environments.*
