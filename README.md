# University Research Project Management System

A full-stack web application designed to manage university research projects, faculty assignments, and student enrollments.

## 🚀 Features

- **Faculty Dashboard**: Manage projects, assign students, and view project statistics.
- **Student Enrollment**: Efficient interface for students to sign up for research projects.
- **Real-time Analytics**: Visual insights into project statuses and team distributions.
- **Database Integration**: Robust backend using MySQL for data integrity and performance.
- **Responsive Design**: Modern, premium UI built with vanilla CSS and JavaScript.

## 🛠️ Tech Stack

### Backend
- **Node.js & Express**: Handling API routes and server logic.
- **MySQL**: Relational database for storing project and user data.
- **dotenv**: Secure environment variable management.
- **express-session**: User session management for secure access.

### Frontend
- **HTML5 & CSS3**: Semantic structure and modern styling.
- **Vanilla JavaScript**: Dynamic interactions and API communication.

## 📁 Project Structure

```bash
├── server.js          # Main Express server and API routes
├── frontend/          # Client-side files
│   ├── index.html     # Main entry point
│   ├── style.css      # Custom UI styles
│   └── app.js         # Frontend logic & API calls
├── .env               # Database credentials (Configuration required)
└── package.json       # Dependencies and scripts
```

## ⚙️ Installation & Setup

1. **Clone the repository**:
   ```bash
   git clone https://github.com/harshkaranje07/research-project-system.git
   cd research-project-system
   ```

2. **Install Dependencies**:
   ```bash
   npm install
   ```

3. **Configure Database**:
   - Create a MySQL database named `ResearchDB`.
   - Update the `.env` file with your local MySQL credentials:
     ```env
     DB_HOST=localhost
     DB_USER=root
     DB_PASSWORD=your_password
     DB_NAME=ResearchDB
     PORT=3000
     ```

4. **Run the Server**:
   ```bash
   node server.js
   ```

5. **Access the App**:
   Open `http://localhost:3000` in your browser.

## 📝 License
This project is licensed under the ISC License.
