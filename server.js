require("dotenv").config();

const express = require("express");
const session = require("express-session");
const MongoStore = require("connect-mongo").default;
const path = require("path");
const authRoutes = require("./routes/authRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");

const examRoutes = require("./routes/examRoutes");



const pageRoutes = require("./routes/pageRoutes");



// Importing express-ejs-layouts
const expressLayouts = require("express-ejs-layouts");




const connectDB = require("./config/db");

const app = express();

// Database connection
connectDB();


// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));



// Static files
app.use(express.static(path.join(__dirname, "public")));

// EJS configuration
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

app.use(expressLayouts);
app.set("layout", "layouts/main");

// Session configuration
app.use(
  session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({
      mongoUrl: process.env.MONGODB_URI
    }),
    cookie: {
      httpOnly: true,
      maxAge: 1000 * 60 * 60 * 24
    }
  })
);

// Session configuration
app.use("/api", dashboardRoutes);


//Routes
app.use("/api/auth", authRoutes);

app.use("/", pageRoutes);

// Admin exam routes
app.use("/admin/exams", examRoutes);

// Home route
app.get("/", (req, res) => {
    res.send("Online Examination System API is running!");
});

// Start server
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});