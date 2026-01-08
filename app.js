const express = require('express');
const bodyParser = require('body-parser');
const session = require('express-session');
const flash = require('connect-flash');
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const User = require('./models/User');
const Course = require('./models/Course');

const app = express();
const PORT = 3000;

/* ------------------ MONGODB ATLAS CONNECTION ------------------ */
const mongoURI = 'mongodb+srv://daiviknaik23_db_user:daiviknaik23@cluster0.jmfwnio.mongodb.net/studentDB?retryWrites=true&w=majority&appName=Cluster0';

mongoose.connect(mongoURI)
  .then(() => console.log('Connected to MongoDB Atlas'))
  .catch(err => console.error('MongoDB connection error:', err));

/* ------------------ MIDDLEWARE ------------------ */
app.set('view engine', 'ejs');
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static('public'));

app.use(session({
  secret: 'yourSecretKey',
  resave: false,
  saveUninitialized: true
}));

app.use(flash());

app.use((req, res, next) => {
  res.locals.success_msg = req.flash('success_msg');
  res.locals.error_msg = req.flash('error_msg');
  next();
});

/* ------------------ ROUTES ------------------ */

// LOGIN PAGE
app.get('/', (req, res) => {
  res.render('login');
});
app.get('/login', (req, res) => {
  res.render('login');
});

// REGISTER PAGE
app.get('/register', (req, res) => {
  res.render('register');
});

/* ------------------ REGISTER USER ------------------ */
app.post('/register', async (req, res) => {
  const { name, email, password } = req.body;

  try {
    const existing = await User.findOne({ email });
    if (existing) {
      req.flash('error_msg', 'Email already registered!');
      return res.redirect('/register');
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = new User({
      name,
      email,
      password: hashedPassword,
      registeredCourses: []
    });

    await user.save();

    req.flash('success_msg', 'Registration successful! Please login.');
    res.redirect('/login');
  } catch (error) {
    console.error(error);
    req.flash('error_msg', 'Registration failed.');
    res.redirect('/register');
  }
});

/* ------------------ LOGIN ------------------ */
app.post('/login', async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await User.findOne({ email });

    if (!user) {
      req.flash('error_msg', 'User not found.');
      return res.redirect('/login');
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      req.flash('error_msg', 'Incorrect password.');
      return res.redirect('/login');
    }

    req.session.userId = user._id;
    req.flash('success_msg', 'Login successful!');
    res.redirect('/dashboard');

  } catch (error) {
    console.error(error);
    req.flash('error_msg', 'Login error.');
    res.redirect('/login');
  }
});

/* ------------------ LOGOUT ------------------ */
app.get('/logout', (req, res) => {
  req.session.destroy(() => {
    res.redirect('/login');
  });
});

/* ------------------ DASHBOARD ------------------ */
app.get('/dashboard', async (req, res) => {
  if (!req.session.userId) {
    req.flash('error_msg', 'Please login first.');
    return res.redirect('/login');
  }

  const user = await User.findById(req.session.userId);
  const displayName = user.name || user.email.split('@')[0];

  res.render('dashboard', { name: displayName });
});

/* ------------------ VIEW ALL COURSES ------------------ */
app.get('/courses', async (req, res) => {
  if (!req.session.userId) {
    req.flash('error_msg', 'Please login first.');
    return res.redirect('/login');
  }

  const courses = await Course.find({});
  res.render('courses', { courses });
});

/* ------------------ REGISTER FOR A COURSE ------------------ */
app.post('/register-course', async (req, res) => {
  if (!req.session.userId) {
    req.flash('error_msg', 'Please login first.');
    return res.redirect('/login');
  }

  const { courseId } = req.body;

  try {
    const user = await User.findById(req.session.userId);

    if (user.registeredCourses.includes(courseId)) {
      req.flash('error_msg', 'You already registered for this course.');
      return res.redirect('/courses');
    }

    user.registeredCourses.push(courseId);
    await user.save();

    req.flash('success_msg', 'Course registered successfully!');
    res.redirect('/courses');

  } catch (error) {
    console.error(error);
    req.flash('error_msg', 'Error registering course.');
    res.redirect('/courses');
  }
});

/* ------------------ VIEW MY COURSES ------------------ */
app.get('/my-courses', async (req, res) => {
  if (!req.session.userId) {
    req.flash('error_msg', 'Please login first.');
    return res.redirect('/login');
  }

  const user = await User.findById(req.session.userId);

  const courses = await Course.find({
    courseId: { $in: user.registeredCourses }
  });

  res.render('my-courses', { courses });
});

/* ------------------ UNREGISTER COURSE ------------------ */
app.post('/unregister-course', async (req, res) => {
  if (!req.session.userId) {
    req.flash('error_msg', 'Please login first.');
    return res.redirect('/login');
  }

  const { courseId } = req.body;

  try {
    await User.findByIdAndUpdate(
      req.session.userId,
      { $pull: { registeredCourses: courseId } }
    );

    req.flash('success_msg', 'Course removed!');
    res.redirect('/my-courses');

  } catch (error) {
    console.error(error);
    req.flash('error_msg', 'Error unregistering course.');
    res.redirect('/my-courses');
  }
});

/* ------------------ SERVER START ------------------ */
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:3000/  `);
});
