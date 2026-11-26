const mongoose = require('mongoose');

const resumeSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  template: {
    type: String,
    default: 'modern',
  },
  personalInfo: {
    fullName: String,
    email: String,
    phone: String,
    location: String,
    linkedin: String,
    portfolio: String,
    summary: String,
    profileImage: String
  },
  experience: [{
    company: String,
    position: String,
    location: String,
    startDate: Date,
    endDate: Date,
    current: Boolean,
    description: String,
    achievements: [String],
  }],
  education: [{
    institution: String,
    degree: String,
    fieldOfStudy: String,
    startDate: Date,
    endDate: Date,
    gpa: String,
  }],
  skills: [String],
  projects: [{
    name: String,
    description: String,
    technologies: [String],
    link: String,
  }],
  certifications: [{
    name: String,
    issuer: String,
    date: Date,
  }],
  languages: [{
    language: String,
    proficiency: String,
  }],
  aiSuggestions: [{
    section: String,
    original: String,
    suggestion: String,
    applied: Boolean,
  }],

template: {
  type: String,
  default: 'modern',
  enum: ['modern', 'professional', 'creative', 'minimal', 'corporate'],
},
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('Resume', resumeSchema);