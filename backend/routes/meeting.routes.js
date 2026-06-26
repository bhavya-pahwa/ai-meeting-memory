const express = require('express');
const router = express.Router();
const {
  uploadMeeting,
  getMeetings,
  getMeeting,
  getMeetingStatus,
  updateMeeting,
  updateActionItem,
  deleteMeeting,
  reprocessMeeting,
} = require('../controllers/meeting.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { upload } = require('../middleware/upload.middleware');
const { validateMeetingUpload } = require('../middleware/validate.middleware');

router.use(authenticate);

router.get('/', getMeetings);
router.post(
  '/upload',
  upload.single('file'),
  validateMeetingUpload,
  uploadMeeting
);
router.get('/:id', getMeeting);
router.get('/:id/status', getMeetingStatus);
router.patch('/:id', updateMeeting);
router.patch('/:id/action-items/:actionItemId', updateActionItem);
router.delete('/:id', deleteMeeting);
router.post('/:id/reprocess', reprocessMeeting);

module.exports = router;
