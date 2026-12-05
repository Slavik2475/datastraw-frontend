# Datastraw – Smart Roster Management System (Frontend)

A web-based workforce and roster management dashboard designed to simplify employee management, scheduling, roster validation, and workforce operations.

The frontend provides an interactive management interface that communicates with the Django REST backend and integrates with automation workflows powered by n8n.

**Live Application:** https://dynamic-hamster-789819.netlify.app/

---

## 1. Overview

The Datastraw Smart Roster Management System helps organizations manage employees, teams, brands, processes, and workforce schedules through a centralized dashboard.

The frontend allows administrators to:

- Monitor workforce and roster information.
- Manage employee records and availability.
- Add and manage organizational data.
- View and manage master data.
- Trigger and monitor automation workflows.
- Identify roster conflicts and coverage gaps.

The application communicates with the backend through HTTP APIs. Roster generation and validation are handled by the Django backend, while n8n provides supplementary automation and AI-powered analysis.

## 2. Technology Stack

| Technology | Purpose |
|---|---|
| HTML5 | Page structure |
| CSS3 | Styling and layouts |
| JavaScript | Frontend functionality and API communication |
| Bootstrap | Responsive UI components and styling |
| Django REST API | Backend communication |
| PostgreSQL | Application database (managed by backend) |
| n8n | Workflow automation and AI integration |
| Netlify | Frontend hosting and deployment |

## 3. Application Pages

The frontend consists of five main sections.

### Overview
- Centralized workforce management dashboard.
- Overview of roster and scheduling information.
- Summary of workforce operations and relevant metrics.

### Team
- View employee information.
- Manage employee availability.
- Record employee unavailability.
- Manage employee-related scheduling information.
- Track the impact of unavailability on existing rosters.

### Add Data
- Add organizational information.
- Enter employee and operational data.
- Submit records to the backend.

### Master Data
- Manage and view organizational reference data.
- Maintain information required for scheduling.
- Organize brands, processes, pods, and related entities.

### Automation
- Access automation-related functionality.
- Trigger supported AI analysis workflows.
- View conflict explanations and automation responses.

## 4. System Architecture

The frontend is part of a larger application architecture.

```text
                 FRONTEND
              HTML / CSS / JS
                    |
                    |
               HTTP Requests
                    |
                    v
             DJANGO BACKEND
                    |
          +---------+---------+
          |                   |
          v                   v
      PostgreSQL       Roster Engine
                          |
                   Deterministic
                  Scheduling Logic
                          |
                          v
                    n8n Workflows
                          |
                    +-----+-----+
                    |           |
                    v           v
               Automation   AI Analysis
                           (LLM-based)
```

### Frontend Responsibilities

- Render the management interface.
- Collect user input.
- Send API requests to the backend.
- Display backend responses.
- Present roster information, validation results, and conflicts.

### Backend Responsibilities

- Manage employees and organizational data.
- Generate rosters using deterministic scheduling logic.
- Validate employee availability and scheduling constraints.
- Detect scheduling conflicts and coverage gaps.
- Store and retrieve application data.

### n8n Responsibilities

- Coordinate automation workflows.
- Handle supplementary AI-powered analysis.
- Generate natural-language explanations for scheduling conflicts.
- Support additional automation integrations.

**Important:** AI is not responsible for assigning employees or making final scheduling decisions. Roster generation and validation remain under the control of the deterministic backend engine.

## 5. Backend Integration

The frontend communicates with the Django backend using HTTP API endpoints.

The backend handles:
- Employee management.
- Brand and process management.
- Pod management.
- Roster generation and retrieval.
- Roster validation.
- Employee unavailability.
- Conflict detection and explanations.

The frontend is dependent on the backend API being accessible for dynamic application functionality.

Backend API Base URL:

```text
https://datastraw-smart-roster-4b9s.onrender.com
```

For API endpoint details, request methods, parameters, and response formats, refer to the backend repository documentation.

## 6. AI and Automation Integration

The application incorporates n8n to support workflow automation and AI-assisted operations.

The integration follows this communication pattern:

1. The frontend initiates an operation.
2. The Django backend processes the request.
3. When required, the backend communicates with an n8n webhook.
4. n8n executes the configured workflow.
5. The workflow performs automation or AI-based analysis.
6. The result is returned to the backend.
7. The frontend displays the response.

This architecture keeps the core scheduling engine independent of AI services.

## 7. Running Locally

The frontend is built using HTML, CSS, JavaScript, and Bootstrap.

No frontend compilation or package build step is required for the static application.

### Prerequisites

- Git
- A modern web browser
- VS Code (recommended)
- Backend API running or accessible

### Clone the Repository

```bash
git clone <FRONTEND_REPOSITORY_URL>
cd <FRONTEND_REPOSITORY_FOLDER>
```

### Run Locally

You can use the VS Code Live Server extension or Python's built-in HTTP server.

```bash
python -m http.server 5500
```

Open the following address:

```text
http://localhost:5500
```

Ensure that the frontend API configuration points to an accessible backend URL.

## 8. Deployment

The frontend is deployed using Netlify.

**Deployment Platform:** Netlify

**Live URL:** https://dynamic-hamster-789819.netlify.app/

The deployment process involves:

1. Connecting the frontend Git repository to Netlify.
2. Configuring the publishing directory.
3. Deploying the static frontend files.
4. Ensuring the frontend communicates with the production backend API.

Since this is a static frontend, no separate frontend build command is required.

## 9. Project Objectives

The frontend aims to provide:

- A centralized workforce management interface.
- Simplified employee and organizational data management.
- Better visibility into roster operations.
- Easy identification of scheduling conflicts.
- Integration with backend scheduling and validation services.
- AI-assisted conflict explanations through n8n workflows.
- A responsive and accessible management dashboard.

## 10. Related Repository

**Backend Repository:** Refer to the Datastraw Smart Roster backend repository for Django APIs, database models, scheduling algorithms, validation logic, and automation integration.

---

Developed as part of the **Datastraw Smart Roster Management System** assessment project.
