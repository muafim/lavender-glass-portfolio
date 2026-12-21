import { z } from "zod";
import { timelineEntry, publication, text } from "./schema";
import { preview } from "./mode";

export const homeStatus = publication.parse("published");
export const showHomeContent = homeStatus === "published" || (preview && homeStatus === "preview");

// Editorial summaries of pages 2 and 9–22.
export const about = {
  title: "Strong decisions begin with good data.",
  introduction: "I’m Karina, a Statistics graduate from Institut Teknologi Sepuluh Nopember with hands-on experience in data analysis, data visualization, statistical modeling, dashboard development and reporting.",
  interests: "My work spans logistics, food manufacturing, government, consulting and social research. I turn raw data into actionable insights through analysis, visualization, clustering and predictive modeling using Python, R, SQL, Excel, SPSS, Looker Studio and Power BI.",
};
export const focusAreas = [
  ["Data Analytics", "Turn operational records into dashboards that show where performance is changing."],
  ["Data Science", "Use statistical modeling, clustering and time series forecasts to investigate patterns."],
  ["Market Intelligence", "Compare market share, traffic and user behavior to answer business questions."],
  ["AI Product Development", "Translate interviews into product hypotheses, prototypes and requirements."],
] as const;
export const workflow = [
  ["Ask", "Start with the decision a team or user needs to make."],
  ["Prepare", "Check records for gaps, errors and inconsistencies."],
  ["Analyze", "Explore trends, segments and relationships."],
  ["Evaluate", "Compare forecasts or test product assumptions."],
  ["Communicate", "Share findings through reports, dashboards and prototypes."],
] as const;

// Project tools are documented in pages 9–20. Additional tools appear on page 4.
export const tools = z.array(z.tuple([text,text])).parse([
  ["Python","python"],["R","r-lang"],["Excel","file-type-excel"],["SPSS","spss"],
  ["Looker Studio","looker-icon"],["Power BI","powerbi"],["MySQL · SQL","mysql-icon"],["Stata","stata-wordmark"],
  ["ArcGIS","arcgis"],["Figma","figma"],["Canva","canva"],["Word","file-type-word"],["PowerPoint","file-type-powerpoint"],
]);
export const skills = {
  technical:["Data Cleaning & Preprocessing","Exploratory Data Analysis","Statistical Analysis","Machine Learning","Reporting","Predictive Modeling","Time Series Analysis","Clustering & Segmentation","Dashboard Development","Spatial Analysis","Financial Analysis","Market Research","Product Research","Product Management"],
  interpersonal:["Leadership","Analytical Thinking","Problem Solving","Teamwork","Critical Thinking","Strategic Planning","Business Communication","Time Management","Attention to Detail"],
};

export type JourneyGroup = {
  id:"experience"|"education"|"organizations"|"certifications";
  title:string; label:string; entries:z.input<typeof timelineEntry>[];
};
export type TimelineEntry = z.input<typeof timelineEntry>;
const committee = z.tuple([text,text,text]);
export const committees = committee.array().parse([
  ["LKMM TD IX Super Nova","Speaker","May 2025"],
  ["Pekan Raya Statistika","Expert Event","Feb – Sep 2024"],
  ["Statistic in Action","Treasurer","Mar – Aug 2024"],
  ["PPU HIMASTA-ITS","Secretarial","Nov – Dec 2023"],
  ["UKM Catur ITS","Internal","Jan – Dec 2023"],
  ["SCETCH","Basketball Event","May – Nov 2023"],
  ["Career & Mentoring","Event","Sep – Oct 2023"],
  ["Aksi Nirwasita 4.0","Data Center","Jun – Sep 2023"],
  ["UKM EXPO ITS","Data Management","May – Sep 2023"],
  ["OKKBK Statistika ITS","Secretarial","Aug 2023"],
  ["GERIGI ITS","Secretarial","Jul – Aug 2023"],
  ["HTTP","MC","Jun – Jul 2023"],
  ["Basic Media Schooling","Secretarial","May – Jun 2023"],
  ["Ini Lho ITS! Forda Jangkar","Treasurer","Oct 2022 – Feb 2023"],
]);

export const publications = z.array(z.object({
  title:text, period:text, identifier:text, url:z.url({protocol:/^https$/}), label:text,
})).parse([
  {title:"Introduction to Python for Statistics and Data Science",period:"2024 · Co-author",
   identifier:"ISBN 978-623-468-227-4",label:"Google Books",
   url:"https://books.google.co.id/books/about/Pengenalan_Python_untuk_Statistika_dan_S.html?id=zCEMEQAAQBAJ&redir_esc=y"},
  {title:"Air Quality Forecasting with Hybrid Statistical–Deep Learning Models",
   period:"2025 conference · Published 2026 · Co-author",identifier:"DOI 10.1007/978-3-032-23407-0_14",
   label:"ITS research record",url:"https://scholar.its.ac.id/en/publications/air-quality-forecasting-with-hybrid-statistical-deep-learning-mod/"},
]);

const credentials = [
  ["AI Basic","IBM SkillsBuild × Dicoding"],
  ["Programming with Python","IBM SkillsBuild × Dicoding"],
  ["Associate Data Scientist + Python","KOMDIGI × Digitalent"],
  ["Data Scientist Supervisor","KOMDIGI × Digitalent"],
  ["Global Consumer Intelligence (GCI) World","Matsuo Laboratory, University of Tokyo"],
  ["Event Management","HIMASTA-ITS"],
  ["Leadership Organization Training","HIMASTA-ITS"],
];

export const experiences:TimelineEntry[] = timelineEntry.array().parse([
  {status:"published",sourcePage:1,title:"HR Data Analyst Intern at Payroll & Management System",organization:"PT Bumi Menara Internusa",period:"Sep 2026 – Present",location:"Surabaya, Indonesia",employmentType:"Intern",companyMarks:[{kind:"image",src:"/images/companies/bumi-menara-internusa.svg",alt:"Bumi Menara Internusa logo"}],responsibilities:[
    "Developed interactive Looker Studio KPI dashboards to monitor production performance and operational efficiency across multiple plants, covering production output, manpower productivity, service rate, quality performance, and inventory metrics.",
    "Processed, cleaned, and validated SAP and non-SAP data, verified calculations, and consolidated Excel-based reports.",
    "Performed data reconciliation, KPI calculations, data validation, and reporting analysis for operational metrics, including production variance, manpower utilization, BOM yield, deadstock, stock opname, complaint, claim-return-rework, and service rate.",
    "Designed KPI reporting workflows, database structures, and dashboard prototypes, collaborating with the IT team to define data requirements and develop a web-based reporting system for BOD and internal stakeholders.",
  ]},
  {status:"published",sourcePage:1,title:"Research Assistant (Analyst)",organization:"PT ITS Tekno Sains × Kementerian Komunikasi dan Digital",period:"Sep 2026 – Nov 2026",location:"Remote",team:"PT ITS Tekno Sains · Kementerian Komunikasi dan Digital",companyMarks:[
    {kind:"image",src:"/images/companies/its-tekno-sains.webp",alt:"PT ITS Tekno Sains logo"},
    {kind:"image",src:"/images/companies/komdigi.svg",alt:"Kementerian Komunikasi dan Digital logo"},
  ],project:"Community Satisfaction Index (CSI), Service Quality Perception Index (SQPI), & Anti-Corruption Perception Index (ACPI)",responsibilities:[
    "Designed survey methodology, developed research frameworks and report structures, determined sampling techniques, and calculated sample sizes.",
    "Conducted data validation and statistical analysis of the 9 SKM assessment elements based on PermenPANRB No. 14/2017, and IKM evaluation including IPKP and IPAK assessment results.",
    "Developed data-driven recommendations for public service improvements and prepared analytical reports for 3 directorates covering 8 public services.",
  ]},
  {status:"published",sourcePage:1,title:"AI Product Manager Intern",organization:"Gapaian",period:"May 2026 – Oct 2026",location:"Remote",employmentType:"Intern",team:"Product & Research Team",companyMarks:[{kind:"image",src:"/images/companies/gapaian.webp",alt:"Gapaian logo"}],responsibilities:[
    "Conducted 25+ user interviews and market research to uncover user pain points, validate product hypotheses, and identify opportunities for new feature development.",
    "Owned the development of 3 product initiatives from concept to prototype, including AI Mock Interview, Application Tracker, and Career Curriculum, translating user insights into PRDs, product flows, feature requirements, and interactive prototypes.",
    "Built the Career Curriculum feature from scratch, defining its structure, key features, learning journey, and curriculum content to support users’ career development.",
    "Performed pre-release product testing and quality control, identifying functional and usability issues before features were published to production.",
  ]},
  {status:"published",sourcePage:2,title:"Marketing Data Analyst Intern at Commercial & Customer Relations Department",organization:"PT Pelindo Terminal Petikemas (SPTP)",period:"Jul 2026 – Sep 2026",location:"Surabaya, Indonesia",employmentType:"Intern",companyMarks:[{kind:"image",src:"/images/companies/pelindo-terminal-petikemas.svg",alt:"Pelindo Terminal Petikemas logo"}],responsibilities:[
    "Analyzed and visualized monthly container traffic performance across 22+ container terminals, using Excel and Python to monitor BOX and TEUs throughput, identify traffic trends, and support commercial performance evaluation.",
    "Compiled, cleaned, and analyzed market share data across 22+ domestic and international container terminals using Excel, supporting competitive analysis and commercial decision-making.",
    "Designed and standardized the end-to-end workflow for the Visit One-on-One customer engagement program, improving consistency in customer visit documentation and feedback collection for the Key Account Management (KAM) team.",
    "Prepared meeting minutes and documented key business discussions, ensuring accurate tracking of action items and operational decisions.",
  ]},
  {status:"published",sourcePage:2,title:"Private Tutor Freelance",organization:"Eduprima Education Group",period:"Apr 2026 – Jun 2026",location:"Surabaya, Indonesia",employmentType:"Freelance",companyMarks:[{kind:"image",src:"/images/companies/eduprima.svg",alt:"Eduprima Education Group logo"}],projectLabel:"Subject",project:"Statistics for Business & Management",responsibilities:[
    "Developed customized learning materials and guided students in solving statistical problems, interpreting results, and preparing for assignments and examinations.",
  ]},
  {status:"published",sourcePage:2,title:"Project Assistant Intern (Data & Monitoring)",organization:"Pusat Studi Potensi Daerah dan Pemberdayaan Masyarakat (PDPM) ITS",period:"Aug 2025 – Dec 2025",location:"Surabaya, Indonesia",employmentType:"Intern",companyMarks:[{kind:"image",src:"/images/companies/pdpm-its.webp",alt:"PDPM ITS logo mark"}],project:"Gerakan 1000 Digital Marketing UMi/UMKM",responsibilities:[
    "Collected, organized, and monitored program data covering 55 UMi/UMKM, 30 students, and 25 lecturers, supporting structured tracking of participant activities and program progress.",
    "Prepared 6 periodic analytical reports within 3 months by consolidating program data, milestones, and participant outcomes to support evidence-based decision-making by project leads.",
    "Coordinated data and reporting requirements with 5 cross-functional team members, ensuring timely data updates and alignment with project timelines.",
  ]},
  {status:"published",sourcePage:2,title:"Data Entry & Validator",organization:"Pusat Studi Potensi Daerah dan Pemberdayaan Masyarakat (PDPM) ITS",period:"Aug 2025 – Oct 2025",location:"Surabaya, Indonesia",companyMarks:[{kind:"image",src:"/images/companies/pdpm-its.webp",alt:"PDPM ITS logo mark"}],project:"Annual Non-Tobacco Income of Contracted Tobacco Farmers in Indonesia (Sadhana)",responsibilities:[
    "Entered and validated 458 survey responses collected across 5 districts in East Java and Central Java, conducting completeness and consistency checks to ensure data quality prior to analysis.",
    "Cleaned and reviewed 90+ records to identify and resolve data errors and inconsistencies, improving dataset accuracy and readiness for statistical analysis.",
  ]},
  {status:"published",sourcePage:2,title:"Data Scientist Intern at Information Technology Team",organization:"DP3APPKB Pemerintah Kota Surabaya",period:"Jan 2025 – Feb 2025",location:"Surabaya, Indonesia",employmentType:"Intern",companyMarks:[{kind:"image",src:"/images/companies/dp3appkb-surabaya.webp",alt:"DP3APPKB Pemerintah Kota Surabaya logo"}],responsibilities:[
    "Analyzed a 7-year social violence dataset (2018–2024) using Python and K-Modes clustering, identifying 4 high-risk demographic segments that informed a city-level policy review affecting an estimated 5,000+ victims.",
    "Developed an interactive Looker Studio dashboard to visualize clustering results and demographic patterns, enabling stakeholders to explore findings and support evidence-based policy evaluation.",
    "Evaluated the effectiveness of 2 public service programs using SPSS and Excel, analyzing program outcomes and generating recommendations that were adopted for internal program assessment.",
    "Prepared analytical reports and communicated data-driven findings to internal stakeholders, translating statistical analysis into actionable insights for policy and program evaluation.",
  ]},
  {status:"published",sourcePage:2,title:"E-Numerator Freelance",organization:"CESSDA",period:"Dec 2023 – Jan 2024",location:"Surabaya, Indonesia",employmentType:"Freelance",companyMarks:[{kind:"initials",value:"C",label:"CESSDA initials"}],responsibilities:[
    "Conducted field interviews with 30+ respondents in 2 weeks following protocols to ensure data quality and consistency.",
    "Validated and entered 30+ survey records into electronic data collection systems, performing quality checks that maintained data accuracy throughout the collection period.",
  ]},
]);

export const journey:JourneyGroup[] = [
  {id:"experience",label:"Professional journey",title:"Work Experience",entries:experiences},
  {id:"education",label:"Academic background",title:"Education",entries:[
    {status:"published",sourcePage:2,title:"Statistics",organization:"Institut Teknologi Sepuluh Nopember",
     detail:"GPA 3.60 · Cum Laude"},
  ]},
  {id:"organizations",title:"Organizational Experience",label:"Leadership & service",entries:[
    {status:"published",sourcePage:7,title:"General Treasurer I",organization:"HIMASTA-ITS",period:"Feb – Dec 2025",
     detail:"I managed a budget exceeding IDR 120 million and improved funding efficiency by 35%. I monitored spending across programs and events, coordinated budget execution with a 95% performance indicator, and developed procedures for funding requests, approvals and accountability."},
    {status:"published",sourcePage:7,title:"General Treasurer II",organization:"HIMASTA-ITS",period:"Mar 2024 – Jan 2025",
     detail:"I implemented transparent financial records and reporting, prepared periodic reports and developed financial procedures. I managed allocations and cash flow and conducted quarterly evaluations, achieving a 97% performance indicator."},
    {status:"published",sourcePage:7,title:"Head of Data Management",organization:"UKM EXPO ITS",period:"Apr 2023 – Apr 2025",
     detail:"I oversaw recruitment, evaluation and ticketing for UKM EXPO 2024, covering more than 15,000 visitors and 5,000 transactions. I contributed to the database and visitor reports, standardized recruitment criteria, attendance tracking and ticketing, and designed marketing strategies that increased ticket sales by over 200 units."},
    {status:"published",sourcePage:7,title:"General Treasurer II",organization:"PSt ITS",period:"Mar 2024 – Feb 2025",
     detail:"I developed annual budgets, oversaw cash flow and conducted investment analysis. I established procedures for internal funds, monitored their use, evaluated performance and worked with stakeholders to maintain transparency."},
  ]},
  {id:"certifications",title:"Courses & Certifications",label:"Credentials",entries:credentials.map(([title,detail])=>({status:"published",sourcePage:5,title,detail}))},
];
