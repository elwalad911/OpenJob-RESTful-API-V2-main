const express = require('express');

const router = express.Router();

router.use('/users', require('./users'));
router.use('/authentications', require('./authentications'));
router.use('/companies', require('./companies'));
router.use('/categories', require('./categories'));
router.use('/jobs', require('./jobs'));
router.use('/bookmarks', require('./bookmarks'));
router.use('/applications', require('./applications'));
router.use('/profile', require('./profile'));
router.use('/documents', require('./documents'));

module.exports = router;
