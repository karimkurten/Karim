import { getCompletedYears } from '../lib/experience';
import employmentHistory from './employmentHistory.json';

export const personalInfo = {
  name: "Karim Chaouki",
  headline: "Your Strategic Partner for HCM & ERP Transformation",
  subtitle: "Bilingual Implementation Manager | PMP | RMP | Scrum Master | Bilingual EN/FR",
  email: "karim.chaouki@gmail.com",
  phone: "437-688-9403",
  linkedin: "https://www.linkedin.com/in/karimchaouki",
  location: "Toronto, ON, Canada",
  resumeUrl: "/resume/KC_PM_Resume.pdf",
  languages: [
    { lang: "English", level: "Fluent" },
    { lang: "French", level: "Fluent" },
    { lang: "Arabic", level: "Native" },
  ],
  summary:
    "I lead complex client implementations from first plan to stable go-live — the kind of projects where the technology is only half the challenge, and the other half is getting every stakeholder, vendor, and client team moving in the same direction.\n\nAs a Bilingual Implementation Manager at Fiserv (Mississauga), I run high-priority client implementations and conversions for large, technical payment-solution deployments. I build the project plans, coordinate product, engineering, sales, and vendor teams, and stay accountable for milestones, quality, and the client's experience through delivery and transition to ongoing service.\n\nBefore Fiserv, I spent three years in ADP Canada's Center of Excellence leading enterprise HCM implementations across Canada and the United States — 102 clients delivered with a 100% on-time record. Structured delivery discipline is what moved those numbers: client satisfaction up 20%, setup errors down 30%, system accuracy at 98%. I also mentored 15+ implementation consultants, because a methodology that only lives in one person's head is a risk, not a process.\n\nMy foundation is financial services. At Laurentian Bank I worked in the Financial Intelligence Unit on AML/KYC analytical frameworks supporting FINTRAC audits, after several years leading bilingual client service teams. That background is why risk management is built into how I run projects rather than bolted on — I hold PMI's PMP and RMP certifications, plus CSM and a Financial Intelligence Specialist designation.\n\nI work fluently in English and French, including full project governance in French for Quebec-based stakeholders, and I am a native Arabic speaker.\n\nThe work I am best positioned for: complex, multi-stakeholder implementations and conversions in payments, financial services, and enterprise software — programs where delivery risk is real, clients are demanding, and \"on time\" has to mean something.",
};

const getClientsServed = () => {
  // Frozen at 102 on Karim's instruction (2026-11-16) — the 102 delivered
  // cross-border projects (each counted once, spanning US and Canada).
  // Previously auto-incremented monthly from a base of 100 (Sep 2026);
  // update this constant manually when the figure changes.
  return 102;
};

export const stats = [
  { value: getClientsServed, suffix: "+", label: "Clients Served" },
  // Cumulative professional experience, computed from verified employment
  // dates in employmentHistory.json (updates automatically over time).
  { value: getCompletedYears(employmentHistory), suffix: "+", label: "Years Experience" },
  { value: 100, suffix: "%", label: "On-Time Delivery" },
  { value: 95, suffix: "%", label: "Client Retention" },
];

export const differentiators = [
  {
    title: "Multi-Jurisdiction Payroll Expert",
    description:
      "Deep expertise in US/Canada cross-border payroll, tax compliance, and multi-province/multi-state HCM deployments.",
    icon: "globe",
  },
  {
    title: "Certified Risk Manager",
    description:
      "RMP-certified professional adept at identifying, mitigating, and managing complex project risks across enterprise implementations.",
    icon: "shield",
  },
  {
    title: "Enterprise HCM Specialist",
    description:
      "Former ADP Center of Excellence lead with hands-on mastery of Workforce Now suite — payroll, benefits, time, talent, and HR workflows.",
    icon: "building",
  },
  {
    title: "Change Management Leader",
    description:
      "Proven ability to drive organizational transformation through structured methodologies, stakeholder engagement, and comprehensive training programs.",
    icon: "trendingUp",
  },
];

export const expertise = [
  {
    name: "Implementation & Delivery",
    icon: "zap",
    items: ["Implementation Management", "Project Management", "Client Onboarding"],
  },
  {
    name: "HCM & HRIS",
    icon: "users",
    items: ["ADP Workforce Now", "System Configuration", "Client Onboarding"],
  },
  {
    name: "Payroll Systems",
    icon: "calculator",
    items: ["US/Canada Payroll", "Multi-Jurisdiction", "Tax Compliance"],
  },
  {
    name: "Agile & Scrum",
    icon: "zap",
    items: ["Sprint Planning", "Daily Standups", "Retrospectives"],
  },
  {
    name: "Risk Management",
    icon: "shieldAlert",
    items: ["RAID Logs", "Mitigation Strategies", "Contingency Planning"],
  },
  {
    name: "Stakeholder Engagement",
    icon: "messageSquare",
    items: ["Executive Communication", "Requirements Gathering", "Gap Analysis"],
  },
  {
    name: "Cross-Border Compliance",
    icon: "landmark",
    items: ["US/Canada Regulations", "AML/KYC", "PCMLTF"],
  },
  {
    name: "Data Migration",
    icon: "database",
    items: ["ETL Processes", "Data Validation", "System Integration"],
  },
  {
    name: "Training & Mentorship",
    icon: "graduationCap",
    items: ["Program Design", "Knowledge Transfer", "Team Development"],
  },
];

export const experience = [
  {
    company: "Fiserv",
    subtitle: "Client Implementations & Conversions",
    role: "Bilingual Implementation Manager",
    period: "10/2026 – Present",
    location: "Mississauga, ON",
    achievements: [
      "Lead complex, high-priority client implementations and conversions for large, technical payment-solution deployments, from initiation to closure",
      "Develop, coordinate, and execute project plans, task schedules, and resource activities to ensure on-time delivery and quality outcomes",
      "Coordinate cross-functional teams across product, engineering, sales, and vendor partners to deliver custom technical solutions",
      "Identify opportunities to streamline procedures and improve product efficiency through process changes and technical solutions",
      "Interface with internal departments, clients, sales, and vendors to align solutions and communicate services clearly",
      "Ensure adherence to project methodologies, delivery processes, and implementation management standards, resolving issues independently and escalating only the most complex matters",
      "Deliver in English and French for clients across Canada",
    ],
  },
  {
    company: "ADP Canada",
    subtitle: "Center of Excellence",
    role: "Senior Project Implementation Consultant",
    period: "06/2023 – 10/2026",
    location: "Toronto, ON",
    achievements: [
      "Led enterprise HCM implementation projects in ADP's Center of Excellence, specializing in complex cross-border deployments for clients across Canada and the United States — end to end, from requirements and configuration through testing, go-live, and stabilization",
      "Implemented the Workforce Now HCM suite for 102 enterprise clients with a 100% on-time completion rate",
      "Improved client satisfaction scores by 20% through a structured implementation methodology",
      "Reduced setup errors by 30% and improved system accuracy to 98%",
      "Mentored 15+ new implementation consultants, accelerating ramp-up time by 25%",
      "Ran bilingual (English/French) delivery and governance for clients with Quebec operations and national footprints",
    ],
  },
  {
    company: "Laurentian Bank",
    subtitle: "Financial Intelligence Unit",
    role: "Analyst, Financial Intelligence Unit",
    period: "03/2022 – 06/2023",
    location: "Toronto, ON",
    achievements: [
      "Led implementation of new analytical frameworks for AML/KYC compliance, increasing detection by 30%",
      "Prepared detailed compliance reports with 100% accuracy supporting FINTRAC audits",
      "Reduced response times to suspicious activity alerts by 25%",
    ],
  },
  {
    company: "Laurentian Bank",
    subtitle: "Customer Service",
    role: "Bilingual Senior Customer Service Officer",
    period: "12/2018 – 03/2022",
    location: "Toronto, ON",
    achievements: [
      "Contributed to 15% increase in customer retention rates maintaining 95% client satisfaction",
      "Reduced average wait times by 30% through cross-functional optimization projects",
      "Delivered training programs for 12+ officers improving onboarding efficiency by 30%",
    ],
  },
  {
    company: "Akalee",
    subtitle: "Project Management",
    role: "Project Coordinator",
    period: "09/2017 – 11/2018",
    location: "Casablanca, Morocco",
    achievements: [
      "Achieved 100% project deadline adherence rate across multiple concurrent initiatives",
      "Increased new client accounts by 30% and maintained 95% retention rate",
      "Reduced project delays by 20% through comprehensive risk analyses",
    ],
  },
  {
    company: "Société Générale",
    subtitle: "Banking Operations",
    role: "Customer Relationship Manager",
    period: "10/2001 – 02/2015",
    location: "Casablanca, Morocco",
    achievements: [
      "Recognized as Employee of the Year (2007) achieving 300% of acquisition targets",
      "Managed high-value client portfolio exceeding 500 accounts with 40% retention increase",
      "Contributed to 35% increase in cross-selling of banking products and services",
    ],
  },
];

export const certifications = [
  {
    name: "PMP",
    fullName: "Project Management Professional",
    org: "Project Management Institute",
    year: "2020",
    icon: "award",
  },
  {
    name: "RMP",
    fullName: "Risk Management Professional",
    org: "Project Management Institute",
    year: "2023",
    icon: "shieldCheck",
  },
  {
    name: "CSM",
    fullName: "Certified Scrum Master",
    org: "Scrum Alliance",
    year: "2023",
    icon: "refreshCw",
  },
  {
    name: "FIS",
    fullName: "Financial Intelligence Specialist",
    org: "ManchesterCF Institute",
    year: "2023",
    icon: "bookOpen",
  },
];

export const metrics = [
  { value: "20%", label: "CSAT Improvement" },
  { value: "30%", label: "Fewer Setup Errors" },
  { value: "15%", label: "Ops Efficiency Boost" },
  { value: "25%", label: "Faster Issue Resolution" },
  { value: "15+", label: "Consultants Mentored" },
  { value: () => `${getClientsServed()}+`, label: "Enterprise Clients" },
  { value: "98%", label: "System Accuracy" },
  { value: "100%", label: "On-Time Delivery" },
];

export const education = [
  {
    degree: "MBA in Finance",
    school: "Cardiff Metropolitan University",
    location: "London, UK",
    period: "2015 – 2016",
  },
  {
    degree: "Master's in Management & Strategy",
    school: "Collège de Sherbrooke",
    location: "Casablanca, Morocco",
    period: "2009 – 2011",
  },
  {
    degree: "Bachelor's in Marketing",
    school: "Collège de Sherbrooke",
    location: "Casablanca, Morocco",
    period: "2007 – 2009",
  },
];

export const testimonials = [
  {
    name: "Nevine Beshara, PCP, BCom.",
    role: "Senior Implementation Specialist",
    company: "ADP",
    relationship: "ADP Team Member",
    text: "Karim brought a strong combination of client-centric focus, technical expertise, and a proactive mindset that made him a reliable go-to person for both our clients and internal teams. His deep understanding of implementation processes, combined with his fluency in both English and French, allowed him to seamlessly guide clients through every phase — ensuring successful launches and high client satisfaction. If you're looking for someone who blends strategic thinking with hands-on execution and always puts the client first, Karim is that person.",
  },
  {
    name: "Jessica Phillips",
    role: "Technical Consultant",
    company: "Dayforce",
    relationship: "Karim's Mentor",
    text: "Karim possessed an insatiable appetite for learning, coupled with an innate desire to assist his colleagues whenever needed. He consistently demonstrated an unwavering commitment to excellence, exemplified in his honorable work ethic and dedication to achieving nothing short of his best. Beyond his impressive certifications, Karim's most striking qualities lie in his compassion, patience, and kindness towards others. I am confident that his talent and dedication will continue to shine brightly wherever his career path may lead.",
  },
  {
    name: "Dr. Said El Mansour Cherkaoui",
    role: "Strategic Catalyst & Policy Adviser",
    company: "International Affairs",
    relationship: "Karim's Mentor",
    text: "Karim has crossed many countries in terms of business cultures and operational management. He has extensive work experience in banking within international institutions. He has also extended his practical knowledge of management by managing directly in Canada several services offering direct solutions to clients at the level of finance, insurance and banking. Karim has been always following and adapting new solutions to every change occurred in his domain of engagement.",
  },
  {
    name: "Tanvi Patel",
    role: "Financial Services Professional",
    company: "Wealthsimple (Formerly Laurentian Bank)",
    relationship: "Colleague",
    text: "It's rare that you come across a standout leader like Karim. I've had the opportunity to work closely with him for two years. He is a fountain of knowledge and experience and always makes time to teach patiently while completing all of his other responsibilities. I continue to be impressed by Karim's ability to handle the toughest clients and situations effortlessly while maintaining objectivity and a positive outlook. Karim earns my highest recommendation.",
  },
  {
    name: "Affie Mobin, PMP",
    role: "AVP, Unsecured Lending & Credit Cards",
    company: "Laurentian Bank",
    relationship: "Cross-Team Colleague",
    text: "I have worked with Karim over the last couple of years and have found him to be a breath of fresh air. He has a customer first approach and has championed multiple innovative ideas and solutions. I have seen instances where Karim has influenced leadership and pushed for cost savings and efficiency enhancements. Overall Karim is a great contributor and delivers value and is passionate about serving our customers.",
  },
  {
    name: "Christina Hutchinson, CTDP, M.Ed.",
    role: "Senior Learning Manager/Partner",
    company: "ERPM",
    relationship: "Colleague",
    text: "Karim is an outstanding team player who exhibits a great amount of passion in what he does. His openness to sharing his extensive knowledge in the banking industry proved to be invaluable to new hires. Karim communicates ideas effectively by relating with those he engages with and his passion and knowledge are unmatched. I would recommend Karim if you're looking for a superstar who inspires others with his ambition to succeed.",
  },
  {
    name: "ASAD DARHBAR",
    role: "Cyber Security Consultant",
    company: "CISSP, CRISC, CISM, CISA",
    relationship: "Karim's Client",
    text: "Karim has strong technical and management skills especially in project management. He has a large experience in managing projects even in complex environments. Karim is a hard worker who always respects his engagements, with a big capacity of listening, communicating and leading a group to realize objectives. I really recommend him as a project manager.",
  },
  {
    name: "Kiran Patel",
    role: "Manager, Administration",
    company: "Laurentian Bank",
    relationship: "Direct Manager",
    text: "I was impressed with Karim's ability to handle any situation calmly and patiently, even with the toughest and difficult callers. This skill of de-escalating and building positive customer experiences created loyalty. Karim is a valuable asset to any organization.",
  },
  {
    name: "Muhsin A.",
    role: "Sr. Implementation Specialist, HR",
    company: "ADP",
    relationship: "ADP Team Member",
    text: "I would say he is among one of the top in regards to his position at ADP. As a team, he has always been present to resolve any issues, very professional and is always on top of his things. It has always been a pleasure working alongside Karim.",
  },
  {
    name: "Laurent Ngono Kede, CIA",
    role: "Lead Risk Internal Auditor",
    company: "Laurentian Bank",
    relationship: "Colleague",
    text: "Supportive, knowledgeable, inspirational and highly committed are strengths that describe Karim. We had the opportunity to collaborate at Laurentian Bank, thus I can testify how trustworthy Karim is. Working with Karim has been my best professional experience since I started my career.",
  },
];

// Public contact email for the /contact page. PLACEHOLDER: Karim will
// provide a new pm.me address — swap CONTACT_EMAIL_PLACEHOLDER for the real
// address here (this is the only place it is defined) and the /contact page
// picks it up automatically.
export const CONTACT_EMAIL = "CONTACT_EMAIL_PLACEHOLDER";

export const navLinks = [
  { label: "About", href: "#about" },
  { label: "Blog", href: "/blog", route: true },
  { label: "Store", href: "/store", route: true },
  { label: "PM & Implementation Jobs", href: "/pm-jobs", route: true },
  { label: "Contact", href: "/contact", route: true },
];




