const Resume = require('../models/Resume');
const OpenAI = require('openai');
const ShareableLink = require('../models/ShareableLink');
const crypto = require('crypto');

// Initialize OpenAI only if API key exists
let openai = null;
try {
  if (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY !== 'your_openai_api_key_here') {
    openai = new OpenAI({ 
      apiKey: process.env.OPENAI_API_KEY 
    });
    console.log('✅ OpenAI initialized');
  } else {
    console.log('⚠️ OpenAI API key not found. AI features will use mock responses.');
  }
} catch (error) {
  console.error('❌ OpenAI initialization failed:', error.message);
}

// Mock AI responses for development (when no API key)
const getMockAISuggestion = (content, type) => {
  const mockSuggestions = {
    summary: `Professional ${type} with proven expertise in delivering high-quality results. 
    Demonstrated ability to lead teams and drive innovation. 
    Strong track record of exceeding expectations and creating value.`,
    
    experience: `• Led cross-functional teams to achieve project milestones
    • Increased efficiency by 35% through process optimization
    • Successfully delivered 10+ major projects ahead of schedule
    • Recognized for outstanding performance and leadership`,
    
    skills: `React, Node.js, Python, MongoDB, AWS, Docker, 
    Kubernetes, CI/CD, Agile Methodologies, Project Management`,
  };
  
  return {
    original: content,
    suggestion: mockSuggestions[type] || `Improved version of: ${content}`
  };
};

const getMockOptimization = () => {
  return {
    summary: "Results-driven professional with 5+ years of experience in full-stack development. Expert in React, Node.js, and cloud technologies. Proven track record of delivering scalable solutions and leading technical teams.",
    skills: ["React", "Node.js", "Python", "MongoDB", "AWS", "Docker", "Kubernetes", "CI/CD"],
    experience: [
      "Led development of microservices architecture serving 1M+ users",
      "Optimized database queries reducing response time by 45%",
      "Implemented CI/CD pipeline reducing deployment time by 60%",
      "Mentored 5 junior developers and conducted code reviews"
    ],
    keywords: ["Cloud Computing", "Microservices", "REST APIs", "Agile", "DevOps", "Scalability"]
  };
};


// Generate unique slug
const generateSlug = (fullName) => {
  const nameSlug = fullName.toLowerCase().replace(/[^a-z0-9]/g, '-').substring(0, 30);
  const randomId = crypto.randomBytes(4).toString('hex');
  return `${nameSlug}-${randomId}`;
};

exports.createResume = async (req, res) => {
  try {
    const resume = new Resume({ ...req.body, user: req.user.userId });
    await resume.save();
    res.status(201).json(resume);
  } catch (error) {
    console.error('Create resume error:', error);
    res.status(500).json({ error: error.message });
  }
};

exports.getUserResumes = async (req, res) => {
  try {
    const resumes = await Resume.find({ user: req.user.userId }).sort('-createdAt');
    res.json(resumes);
  } catch (error) {
    console.error('Get resumes error:', error);
    res.status(500).json({ error: error.message });
  }
};

exports.getResumeById = async (req, res) => {
  try {
    const resume = await Resume.findOne({ _id: req.params.id, user: req.user.userId });
    if (!resume) return res.status(404).json({ error: 'Resume not found' });
    res.json(resume);
  } catch (error) {
    console.error('Get resume by id error:', error);
    res.status(500).json({ error: error.message });
  }
};

exports.updateResume = async (req, res) => {
  try {
    const resume = await Resume.findOneAndUpdate(
      { _id: req.params.id, user: req.user.userId },
      { ...req.body, updatedAt: Date.now() },
      { new: true }
    );
    if (!resume) return res.status(404).json({ error: 'Resume not found' });
    res.json(resume);
  } catch (error) {
    console.error('Update resume error:', error);
    res.status(500).json({ error: error.message });
  }
};

exports.deleteResume = async (req, res) => {
  try {
    const resume = await Resume.findOneAndDelete({ _id: req.params.id, user: req.user.userId });
    if (!resume) return res.status(404).json({ error: 'Resume not found' });
    res.json({ message: 'Resume deleted successfully' });
  } catch (error) {
    console.error('Delete resume error:', error);
    res.status(500).json({ error: error.message });
  }
};

exports.getAISuggestions = async (req, res) => {
  try {
    const { content, type } = req.body;
    
    console.log('AI Suggestion request:', { type, contentLength: content?.length });
    
    if (!content || content.trim() === '') {
      return res.status(400).json({ error: 'Content is required' });
    }
    
    // If OpenAI is not available, return mock response
    if (!openai) {
      console.log('Using mock AI suggestion (no API key)');
      const mockResponse = getMockAISuggestion(content, type);
      return res.json(mockResponse);
    }
    
    // Create prompt based on type
    let prompt = '';
    switch(type) {
      case 'summary':
        prompt = `Improve this professional summary for a resume: "${content}"
        Make it more impactful, professional, and ATS-friendly. 
        Focus on achievements, skills, and value proposition.
        Keep it concise (2-3 sentences).`;
        break;
      case 'experience':
        prompt = `Improve this work experience bullet point: "${content}"
        Make it more achievement-oriented using action verbs.
        Add metrics and quantifiable results where possible.
        Keep it professional and impactful.`;
        break;
      case 'skills':
        prompt = `Review and improve these skills: "${content}"
        Organize them by category, add relevant missing skills.
        Make them more specific and industry-relevant.`;
        break;
      default:
        prompt = `Improve this ${type} for a resume: "${content}"
        Make it professional and impactful.`;
    }
    
    const completion = await openai.chat.completions.create({
      model: "gpt-3.5-turbo",
      messages: [
        { 
          role: "system", 
          content: "You are an expert resume writer helping improve resume content. Provide clear, professional suggestions." 
        },
        { role: "user", content: prompt }
      ],
      max_tokens: 500,
      temperature: 0.7,
    });
    
    const suggestion = completion.choices[0].message.content;
    res.json({ original: content, suggestion });
    
  } catch (error) {
    console.error('AI Suggestion error:', error.message);
    
    // Return mock response on error
    const mockResponse = getMockAISuggestion(req.body.content, req.body.type);
    res.json(mockResponse);
  }
};

exports.optimizeWithAI = async (req, res) => {
  try {
    const { jobDescription, currentResume } = req.body;
    
    console.log('AI Optimization request:', { 
      jobDescriptionLength: jobDescription?.length,
      hasResume: !!currentResume 
    });
    
    if (!jobDescription || jobDescription.trim() === '') {
      return res.status(400).json({ error: 'Job description is required' });
    }
    
    // If OpenAI is not available, return mock response
    if (!openai) {
      console.log('Using mock optimization (no API key)');
      const mockResponse = getMockOptimization();
      return res.json(mockResponse);
    }
    
    const prompt = `Job Description: "${jobDescription}"
    
    Current Resume: ${JSON.stringify(currentResume)}
    
    Please provide:
    1. An optimized professional summary
    2. Key skills to highlight (as array)
    3. Improved experience bullet points (as array)
    4. Important keywords to include (as array)
    
    Return as JSON only, no other text. Format:
    {
      "summary": "...",
      "skills": ["skill1", "skill2"],
      "experience": ["bullet1", "bullet2"],
      "keywords": ["keyword1", "keyword2"]
    }`;
    
    const completion = await openai.chat.completions.create({
      model: "gpt-3.5-turbo",
      messages: [
        { 
          role: "system", 
          content: "You are an expert resume optimizer. Return only valid JSON without any markdown formatting." 
        },
        { role: "user", content: prompt }
      ],
      max_tokens: 1000,
      temperature: 0.7,
    });
    
    let suggestions;
    try {
      // Clean the response in case it has markdown
      let responseText = completion.choices[0].message.content;
      responseText = responseText.replace(/```json\n?/g, '').replace(/```\n?/g, '');
      suggestions = JSON.parse(responseText);
    } catch (parseError) {
      console.error('Failed to parse OpenAI response:', parseError);
      suggestions = getMockOptimization();
    }
    
    res.json(suggestions);
    
  } catch (error) {
    console.error('AI Optimization error:', error.message);
    
    // Return mock response on error
    const mockResponse = getMockOptimization();
    res.json(mockResponse);
  }
};


exports.analyzeATS = async (req, res) => {
  try {
    const { resume, jobDescription } = req.body;
    
    // Extract keywords from resume
    const resumeText = JSON.stringify(resume).toLowerCase();
    const jobText = jobDescription.toLowerCase();
    
    // Extract common keywords
    const commonKeywords = [
      'react', 'node.js', 'python', 'javascript', 'typescript', 'java',
      'mongodb', 'postgresql', 'mysql', 'aws', 'docker', 'kubernetes',
      'agile', 'scrum', 'leadership', 'communication', 'teamwork',
      'full stack', 'frontend', 'backend', 'api', 'rest', 'graphql'
    ];
    
    const presentKeywords = [];
    const missingKeywords = [];
    
    for (const keyword of commonKeywords) {
      if (resumeText.includes(keyword) && jobText.includes(keyword)) {
        presentKeywords.push(keyword);
      } else if (jobText.includes(keyword) && !resumeText.includes(keyword)) {
        missingKeywords.push(keyword);
      }
    }
    
    // Calculate score
    const totalKeywords = presentKeywords.length + missingKeywords.length;
    const score = totalKeywords > 0 ? Math.round((presentKeywords.length / totalKeywords) * 100) : 0;
    
    // Generate suggestions
    const suggestions = [];
    if (missingKeywords.length > 0) {
      suggestions.push(`Add these keywords: ${missingKeywords.slice(0, 5).join(', ')}`);
    }
    if (resume.experience?.length < 2) {
      suggestions.push('Add more work experience details');
    }
    if (!resume.personalInfo?.summary) {
      suggestions.push('Add a professional summary');
    }
    if (resume.skills?.length < 10) {
      suggestions.push('Add more technical skills');
    }
    
    res.json({
      score,
      presentKeywords,
      missingKeywords,
      suggestions,
      totalKeywords: presentKeywords.length + missingKeywords.length,
      matchedKeywords: presentKeywords.length
    });
    
  } catch (error) {
    console.error('ATS Analysis error:', error);
    res.status(500).json({ error: error.message });
  }
};


exports.generateCoverLetter = async (req, res) => {
  try {
    const { resume, jobDescription, companyName, recipientName, tone } = req.body;
    
    console.log('Generating cover letter for:', resume?.personalInfo?.fullName);
    
    // Mock cover letter templates based on tone
    const mockLetters = {
      professional: `[Current Date]

${recipientName || 'Hiring Manager'}
${companyName || '[Company Name]'}

Dear ${recipientName || 'Hiring Manager'},

I am writing to express my sincere interest in the position at ${companyName || 'your company'}. With my background in full-stack development and passion for creating impactful solutions, I am confident I would be a valuable addition to your team.

Throughout my career as a ${resume?.experience?.[0]?.position || 'Full Stack Developer'}, I have developed strong expertise in ${resume?.skills?.slice(0, 5).join(', ') || 'modern web technologies'}. My experience includes building scalable applications, collaborating with cross-functional teams, and delivering high-quality results under tight deadlines.

I am particularly drawn to this opportunity because it aligns perfectly with my career goals and technical expertise. I am eager to bring my problem-solving abilities and dedication to excellence to ${companyName || 'your organization'}.

Thank you for considering my application. I look forward to the possibility of discussing how my skills and experience can contribute to your team's success.

Sincerely,
${resume?.personalInfo?.fullName || 'Candidate'}
${resume?.personalInfo?.phone || ''}
${resume?.personalInfo?.email || ''}`,

      enthusiastic: `[Current Date]

${recipientName || 'Hiring Manager'}
${companyName || '[Company Name]'}

Dear ${recipientName || 'Hiring Manager'},

I am THRILLED to apply for the position at ${companyName || 'your company'}! As a passionate ${resume?.experience?.[0]?.position || 'Full Stack Developer'} who loves building amazing things, I couldn't be more excited about this opportunity.

What gets me excited every morning? Working with technologies like ${resume?.skills?.slice(0, 5).join(', ') || 'modern tech stacks'} and seeing ideas come to life. I've spent the last several years honing my craft and I'm ready to bring that energy to ${companyName || 'your team'}!

I would love to chat more about how I can contribute to your exciting projects. When would be a good time to connect?

Excitedly yours,
${resume?.personalInfo?.fullName || 'Candidate'}`,

      confident: `[Current Date]

${recipientName || 'Hiring Manager'}
${companyName || '[Company Name]'}

Dear ${recipientName || 'Hiring Manager'},

I am confident that I am the ideal candidate for the position at ${companyName || 'your company'}. My track record speaks for itself: ${resume?.experience?.length || 'multiple'} years of experience delivering successful projects using ${resume?.skills?.slice(0, 5).join(', ') || 'cutting-edge technologies'}.

Key achievements I would bring to your team:
• Proven ability to deliver complex projects on time
• Expertise in full-stack development
• Strong leadership and mentoring capabilities

I look forward to demonstrating my value to ${companyName || 'your organization'}.

Best regards,
${resume?.personalInfo?.fullName || 'Candidate'}`,

      humble: `[Current Date]

${recipientName || 'Hiring Manager'}
${companyName || '[Company Name]'}

Dear ${recipientName || 'Hiring Manager'},

I am honored to apply for the position at ${companyName || 'your company'}. While I am grateful for the opportunities I've had as a ${resume?.experience?.[0]?.position || 'developer'}, I recognize that I still have much to learn, and I am excited about the growth opportunity this role offers.

I have been fortunate to work with ${resume?.skills?.slice(0, 3).join(', ') || 'various technologies'}, and I would be grateful for the chance to contribute to ${companyName || 'your team'} while continuing to develop my skills.

Thank you for your consideration. I would be honored to discuss how I can support your team.

Respectfully,
${resume?.personalInfo?.fullName || 'Candidate'}`,

      creative: `[Current Date]

${recipientName || 'Hiring Manager'}
${companyName || '[Company Name]'}

Hello ${recipientName?.split(' ')[0] || 'there'}! ✨

Picture this: A developer who codes with passion, solves problems with creativity, and brings ideas to life with ${resume?.skills?.slice(0, 3).join(', ') || 'magic'}. That's me! 🚀

I'm not just looking for any job - I'm looking to join ${companyName || 'an amazing team'} where I can make a real impact. With my background in creating awesome applications and my love for learning new things, I know I can bring something special to your team.

Let's create something amazing together! When can we chat? 💫

Creatively yours,
${resume?.personalInfo?.fullName || 'Candidate'}`
    };

    const coverLetter = mockLetters[tone] || mockLetters.professional;
    
    res.json({ coverLetter });
    
  } catch (error) {
    console.error('Cover letter error:', error);
    // Return mock response even on error
    res.json({ 
      coverLetter: `Dear Hiring Manager,

I am writing to express my interest in the position at your company. With my background in software development and passion for technology, I believe I would be a valuable addition to your team.

Throughout my career, I have developed strong skills in full-stack development and have successfully delivered multiple projects. I am excited about the opportunity to contribute to your organization's success.

I look forward to discussing how my skills and experience align with your needs.

Sincerely,
${req.body?.resume?.personalInfo?.fullName || 'Candidate'}`
    });
  }
};

// Create shareable link
exports.createShareableLink = async (req, res) => {
  try {
    const { resumeId, password, expiresIn, requirePassword } = req.body;
    const userId = req.user.userId;

    // Check if resume exists and belongs to user
    const resume = await Resume.findOne({ _id: resumeId, user: userId });
    if (!resume) {
      return res.status(404).json({ error: 'Resume not found' });
    }

    // Check if link already exists
    let existingLink = await ShareableLink.findOne({ resumeId, userId, isActive: true });
    if (existingLink) {
      return res.json({
        shareableUrl: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/shared/${existingLink.slug}`,
        linkId: existingLink._id,
        slug: existingLink.slug,
      });
    }

    // Calculate expiration date
    let expiresAt = null;
    if (expiresIn && expiresIn !== 'never') {
      const days = parseInt(expiresIn);
      expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + days);
    }

    // Generate unique ID and slug
    const uniqueId = crypto.randomBytes(16).toString('hex');
    const slug = generateSlug(resume.personalInfo?.fullName || 'resume');

    // Hash password if provided
    let hashedPassword = null;
    if (requirePassword && password) {
      const bcrypt = require('bcryptjs');
      hashedPassword = await bcrypt.hash(password, 10);
    }

    const shareableLink = new ShareableLink({
      resumeId,
      userId,
      uniqueId,
      slug,
      password: hashedPassword,
      expiresAt,
      isActive: true,
    });

    await shareableLink.save();

    const shareableUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/shared/${slug}`;

    res.json({
      shareableUrl,
      linkId: shareableLink._id,
      slug,
      expiresAt,
      hasPassword: !!hashedPassword,
    });
  } catch (error) {
    console.error('Create shareable link error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Get shared resume by slug (public access - no auth required)
exports.getSharedResume = async (req, res) => {
  try {
    const { slug } = req.params;
    
    // Handle both GET and POST requests
    let password = null;
    if (req.method === 'POST' && req.body) {
      password = req.body.password;
    }
    
    console.log('Shared resume requested for slug:', slug);
    
    const link = await ShareableLink.findOne({ slug, isActive: true });
    if (!link) {
      return res.status(404).json({ error: 'Shareable link not found or expired' });
    }

    // Check expiration
    if (link.expiresAt && new Date() > link.expiresAt) {
      link.isActive = false;
      await link.save();
      return res.status(410).json({ error: 'This shareable link has expired' });
    }

    // Check password
    if (link.password) {
      if (!password) {
        return res.status(401).json({ requiresPassword: true, error: 'Password required' });
      }
      const bcrypt = require('bcryptjs');
      const isValid = await bcrypt.compare(password, link.password);
      if (!isValid) {
        return res.status(401).json({ error: 'Invalid password', requiresPassword: true });
      }
    }

    // Increment views
    link.views += 1;
    await link.save();

    // Get resume data
    const resume = await Resume.findOne({ _id: link.resumeId });
    if (!resume) {
      return res.status(404).json({ error: 'Resume not found' });
    }

    // Return resume without sensitive data
    const resumeData = resume.toObject();
    delete resumeData.__v;
    
    res.json({ 
      resume: resumeData, 
      link: { 
        views: link.views, 
        createdAt: link.createdAt,
        expiresAt: link.expiresAt 
      } 
    });
  } catch (error) {
    console.error('Get shared resume error:', error);
    res.status(500).json({ error: 'Failed to load shared resume' });
  }
};

// Get all shareable links for user
exports.getUserShareableLinks = async (req, res) => {
  try {
    const links = await ShareableLink.find({ userId: req.user.userId, isActive: true })
      .populate('resumeId', 'personalInfo')
      .sort('-createdAt');
    
    res.json(links);
  } catch (error) {
    console.error('Get user shareable links error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Delete shareable link
exports.deleteShareableLink = async (req, res) => {
  try {
    const { linkId } = req.params;
    const link = await ShareableLink.findOne({ _id: linkId, userId: req.user.userId });
    
    if (!link) {
      return res.status(404).json({ error: 'Link not found' });
    }
    
    link.isActive = false;
    await link.save();
    
    res.json({ message: 'Shareable link disabled successfully' });
  } catch (error) {
    console.error('Delete shareable link error:', error);
    res.status(500).json({ error: error.message });
  }
};