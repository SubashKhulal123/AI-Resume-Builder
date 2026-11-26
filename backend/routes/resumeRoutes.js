// backend/routes/resumeRoutes.js
const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const {
  createResume,
  getUserResumes,
  getResumeById,
  updateResume,
  deleteResume,
  getAISuggestions,
  optimizeWithAI,
  analyzeATS,
  generateCoverLetter,
  createShareableLink,
  getUserShareableLinks,
  deleteShareableLink,
  getSharedResume,
} = require('../controllers/resumeController');

// Apply auth middleware to all routes
router.use(authMiddleware);

// ===== SPECIFIC ROUTES (MUST come before /:id) =====
router.post('/create-shareable-link', createShareableLink);
router.get('/shareable-links', getUserShareableLinks);
router.delete('/shareable-link/:linkId', deleteShareableLink);
router.post('/ai-suggestions', getAISuggestions);
router.post('/optimize', optimizeWithAI);
router.post('/analyze-ats', analyzeATS);
router.post('/generate-cover-letter', generateCoverLetter);

// ===== CRUD ROUTES (/:id MUST come last) =====
router.post('/', createResume);
router.get('/', getUserResumes);
router.get('/:id', getResumeById);
router.put('/:id', updateResume);
router.delete('/:id', deleteResume);

module.exports = router;