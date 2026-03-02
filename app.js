const express = require('express');
const { engine } = require('express-handlebars');
const multiparty = require('multiparty');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Set up Handlebars as the view engine
app.engine('hbs', engine({
  extname: '.hbs',
  defaultLayout: 'main',
  layoutsDir: path.join(__dirname, 'views/layouts'),
  helpers: {
    eq: function (a, b) {
      return a === b;
    }
  }
}));
app.set('view engine', 'hbs');
app.set('views', path.join(__dirname, 'views'));

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, 'public/uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// GET /register - Show registration form
app.get('/register', (req, res) => {
  res.render('register', { title: 'Register' });
});

// POST /register - Handle form submission
app.post('/register', (req, res) => {
  // 1. Initialize the multiparty form
  const form = new multiparty.Form();

  // 2. Parse the request
  form.parse(req, (err, fields, files) => {
    if (err) {
      return res.status(500).render('register', {
        title: 'Register',
        error: 'Something went wrong while processing your submission. Please try again.',
      });
    }

    // Extract text fields
    const name = fields.name ? fields.name[0] : '';
    const email = fields.email ? fields.email[0] : '';
    const course = fields.course ? fields.course[0] : '';

    // 3. Validation - Check if a file was uploaded
    if (!files.profilePicture || files.profilePicture.length === 0 || !files.profilePicture[0].size) {
      return res.status(400).render('register', {
        title: 'Register',
        error: 'Please upload a profile picture.',
        name,
        email,
        course,
      });
    }

    const uploadedFile = files.profilePicture[0];
    const originalName = uploadedFile.originalFilename;
    const mimeType = uploadedFile.headers['content-type'];

    // (Optional) Check if the file is an image
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png'];
    if (!allowedTypes.includes(mimeType)) {
      return res.status(400).render('register', {
        title: 'Register',
        error: 'Invalid file type. Please upload a .jpg, .jpeg, or .png image.',
        name,
        email,
        course,
      });
    }

    // 4. File Handling - Move file from temp location to ./public/uploads
    const ext = path.extname(originalName);
    const safeFileName = `${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`;
    const destPath = path.join(uploadsDir, safeFileName);

    fs.rename(uploadedFile.path, destPath, (renameErr) => {
      if (renameErr) {
        // If rename fails (cross-device), try copy + delete
        const readStream = fs.createReadStream(uploadedFile.path);
        const writeStream = fs.createWriteStream(destPath);

        readStream.on('error', () => {
          return res.status(500).render('register', {
            title: 'Register',
            error: 'Failed to save your profile picture. Please try again.',
          });
        });

        writeStream.on('finish', () => {
          fs.unlink(uploadedFile.path, () => {}); // Clean up temp file
          // 5. Render profile view
          return res.render('profile', {
            title: `Welcome, ${name}!`,
            name,
            email,
            course,
            imagePath: `/uploads/${safeFileName}`,
          });
        });

        readStream.pipe(writeStream);
        return;
      }

      // 5. Response - Render the profile.hbs view
      return res.render('profile', {
        title: `Welcome, ${name}!`,
        name,
        email,
        course,
        imagePath: `/uploads/${safeFileName}`,
      });
    });
  });
});

// Redirect root to /register
app.get('/', (req, res) => res.redirect('/register'));

app.listen(PORT, () => {
  console.log(`✅ Server running at http://localhost:${PORT}`);
  console.log(`📋 Visit http://localhost:${PORT}/register to get started`);
});
