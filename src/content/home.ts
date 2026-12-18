import { z } from "zod";
import { timelineEntry, publication, text } from "./schema";
import { preview } from "./mode";

export const homeStatus = publication.parse("published");
export const showHomeContent = homeStatus === "published" || (preview && homeStatus === "preview");

// Editorial summaries of pages 2 and 9–22.
export const about = {
  title: "Strong decisions begin with good data.",
  introduction: "I’m Karina, a Statistics graduate from Institut Teknologi Sepuluh Nopember. My work spans data analytics, market intelligence, business analysis and AI product development.",
  interests: "I’ve studied container traffic, forecast air quality and interviewed job seekers about interview practice. I use statistical models, dashboards and prototypes to help teams decide what to do next.",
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

export const journey:JourneyGroup[] = [
  {id:"experience",label:"Professional journey",title:"Work Experience",entries:[
    {status:"published",sourcePage:9,title:"Marketing Data Analyst",organization:"PT Pelindo Terminal Petikemas",period:"Jul – Sep",
     detail:"I visualized monthly container throughput in boxes and TEUs across 22+ terminals to monitor operational performance and traffic trends. I compiled and analyzed market share across those terminals for competitive analysis. I also designed the Visit One-on-One workflow to standardize customer visits for the Key Account Management team and documented key business discussions in meeting minutes."},
    {status:"published",sourcePage:10,title:"AI Product Manager",organization:"Gapaian",period:"May – Oct",
     detail:"I conducted 25+ user interviews and researched the market to identify customer needs and turn pain points into product hypotheses. I designed the end-to-end AI Mock Interview prototype that informed the feature implemented on the production website. I translated user insights into product requirements documents and developed learning modules and job preparation materials for the SIAP KERJA career readiness curriculum."},
    {status:"published",sourcePage:11,title:"Data & Monitoring (Research Assistant)",organization:"Pusat Studi PDPM ITS",
     detail:"I supported data collection and administrative documentation for 55 UMi/UMKM businesses, 30 students and 25 lectures. I prepared six analytical reports in three months on program milestones and participant outcomes. I coordinated with five cross-functional team members to align implementation with the reporting schedule."},
    {status:"published",sourcePage:11,title:"Data Entry & Validator",organization:"Pusat Studi PDPM ITS",
     detail:"I entered and validated 458 survey responses from five districts in East and Central Java, checking for completeness and consistency before analysis. I cleaned and checked 90+ records for errors to prepare the dataset for statistical analysis."},
    {status:"published",sourcePage:12,title:"Data Scientist",organization:"Pemerintah Kota Surabaya",period:"Jan – Feb",
     detail:"I applied K-Modes clustering to seven years of social violence data (2018–2024), identifying four high-risk demographic segments. This informed a city policy review concerning an estimated 5,000+ victims. I built a Looker Studio dashboard, evaluated two public service programs using SPSS and Excel, and reported findings to internal stakeholders."},
  ]},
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
