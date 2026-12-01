const express = require("express");
const {createCanvas} = require("canvas");
const fs = require("fs");
const path = require("path");
const canvas = createCanvas(800,400);
const ctx = canvas.getContext("2d");
const mongoose = require("mongoose");
require("dotenv").config();
mongoose.connect(process.env.MONGODB_URI).then(()=>{
    console.log("Connected to db");
}).catch((err)=>{
    console.log(err);
});
const app = express();
const {Counter} = require("./Counter.js");
const { generateHook, generateDetledExplanation } = require("./.js");
const { ensureTelegraphToken, publishPage, uploadImageToTelegraph } = require("./telegraph.js");
const PORT = process.env.PORT || 5000;
const TelegramBot = require('node-telegram-bot-api');
const token = process.env.TELEGRAM_BOT_API;
const targetChannelId = process.env.TARGET_CHANNEL_ID;
const channelWatermark = process.env.CHANNEL_WATERMARK || "https://t.me/technicalterms_simplified";
const techJargons = [
  // Telecom Industry Fundamentals
  "Introduction to Telecommunications",
  "History of Telecommunications",
  "How Telecom Operators Work",
  "Telecom Ecosystem and Stakeholders",
  "Mobile Network Operator (MNO)",
  "Mobile Virtual Network Operator (MVNO)",
  "MNO vs MVNO",
  "Retail Telecommunications",
  "Wholesale Telecommunications",
  "Enterprise Telecommunications",
  "Telecom Business Models",
  "Telecom Revenue Models",
  "Telecom Industry Terminology",

  // Evolution of Mobile Networks
  "Evolution of Mobile Communication",
  "1G Architecture and Technology",
  "2G Architecture and Technology",
  "GSM Architecture",
  "GPRS",
  "EDGE",
  "3G Architecture",
  "UMTS",
  "HSPA and HSPA+",
  "4G Architecture",
  "LTE",
  "LTE-Advanced",
  "5G Architecture",
  "5G NSA vs 5G SA",
  "VoLTE",
  "VoNR",
  "Future of Mobile Networks",

  // Mobile Network Architecture
  "Mobile Network Architecture",
  "Radio Access Network (RAN)",
  "Mobile Core Network",
  "Base Transceiver Station (BTS)",
  "Base Station Controller (BSC)",
  "Mobile Switching Center (MSC)",
  "NodeB",
  "Radio Network Controller (RNC)",
  "eNodeB",
  "gNodeB",
  "Home Location Register (HLR)",
  "Visitor Location Register (VLR)",
  "Authentication Center (AuC)",
  "Equipment Identity Register (EIR)",
  "Home Subscriber Server (HSS)",
  "Evolved Packet Core (EPC)",
  "5G Core Network",
  "Control Plane",
  "User Plane",
  "Network Architecture Evolution",

  // SIM and Subscriber Management
  "SIM Card Architecture",
  "Physical SIM",
  "eSIM Architecture",
  "iSIM Fundamentals",
  "International Mobile Subscriber Identity (IMSI)",
  "Mobile Station International Subscriber Directory Number (MSISDN)",
  "International Mobile Equipment Identity (IMEI)",
  "Integrated Circuit Card Identifier (ICCID)",
  "Temporary Mobile Subscriber Identity (TMSI)",
  "Globally Unique Temporary Identifier (GUTI)",
  "Subscription Permanent Identifier (SUPI)",
  "Subscription Concealed Identifier (SUCI)",
  "Access Point Name (APN)",
  "Public Land Mobile Network (PLMN)",
  "Mobile Country Code (MCC)",
  "Mobile Network Code (MNC)",
  "SIM Authentication",
  "Subscriber Identity Management",
  "SIM Lifecycle Management",
  "Mobile Number Management",

  // Telecom Services
  "Mobile Voice Services",
  "Mobile Originated Calls (MO)",
  "Mobile Terminated Calls (MT)",
  "SMS Architecture",
  "MO-SMS",
  "MT-SMS",
  "Multimedia Messaging Service (MMS)",
  "Mobile Data Services",
  "Packet-Switched Communication",
  "Circuit-Switched Communication",
  "Voice over LTE (VoLTE)",
  "Voice over WiFi (VoWiFi)",
  "Voice over New Radio (VoNR)",
  "Domestic Roaming",
  "International Roaming",
  "International Direct Dialing (ISD)",
  "Mobile Data Sessions",
  "Quality of Service (QoS)",
  "Quality of Experience (QoE)",

  // BSS and OSS Fundamentals
  "Introduction to Business Support Systems (BSS)",
  "Introduction to Operations Support Systems (OSS)",
  "BSS vs OSS",
  "BSS Architecture",
  "OSS Architecture",
  "BSS and OSS Integration",
  "Traditional Telecom Architecture",
  "Modern Telecom Architecture",
  "Telecom Application Ecosystem",

  // Customer Relationship Management
  "Customer Relationship Management (CRM)",
  "Telecom Customer Lifecycle Management",
  "Customer Onboarding",
  "Customer Profile Management",
  "Individual Customer Management",
  "Corporate Customer Management",
  "Customer Account Management",
  "Subscriber Account Management",
  "Customer Segmentation",
  "Customer Care Management",
  "Complaint Management",
  "Trouble Ticket Management",
  "Customer Relationship Hierarchy",

  // Product Catalog Management
  "Product Catalog Management",
  "Product vs Service vs Resource",
  "Commercial Product Management",
  "Technical Service Management",
  "Product Offering Management",
  "Product Bundle Management",
  "Product Specification Management",
  "Product Pricing Configuration",
  "Product Eligibility Rules",
  "Product Compatibility Rules",
  "Product Lifecycle Management",
  "Product Catalog Versioning",

  // Order Management
  "Telecom Order Management",
  "Customer Order Lifecycle",
  "Order Capture",
  "Order Validation",
  "Order Decomposition",
  "Order Orchestration",
  "Order Fulfillment",
  "Order Provisioning",
  "Order Tracking",
  "Order Cancellation",
  "Order Modification",
  "Order State Management",
  "Order Fallout Management",
  "Order Retry and Recovery",

  // Subscriber and Account Management
  "Subscriber Management",
  "Customer vs Account vs Subscriber",
  "Subscriber Provisioning",
  "Subscription Management",
  "Account Hierarchy",
  "Account Balance Management",
  "Subscriber Status Management",
  "Active Subscriber Management",
  "Suspended Subscriber Management",
  "Terminated Subscriber Management",
  "SIM Activation",
  "SIM Deactivation",
  "Mobile Number Assignment",
  "Prepaid Subscriber Lifecycle",
  "Postpaid Subscriber Lifecycle",
  "Subscriber Migration",

  // Service Provisioning
  "Telecom Service Provisioning",
  "Service Activation",
  "Service Deactivation",
  "Service Suspension",
  "Service Restoration",
  "SIM Provisioning",
  "Voice Service Provisioning",
  "Data Service Provisioning",
  "APN Provisioning",
  "Network Provisioning",
  "Service Configuration",
  "Provisioning Workflows",
  "Provisioning Failure Handling",
  "Provisioning Retry Mechanisms",

  // Inventory Management
  "Telecom Inventory Management",
  "Physical Inventory Management",
  "Logical Inventory Management",
  "SIM Inventory Management",
  "MSISDN Inventory Management",
  "Device Inventory Management",
  "Network Resource Inventory",
  "Resource Allocation",
  "Resource Reservation",
  "Number Management",
  "Inventory Synchronization",
  "Inventory Reconciliation",

  // Charging Fundamentals
  "Telecom Charging Fundamentals",
  "Charging vs Billing",
  "Online Charging System (OCS)",
  "Offline Charging System",
  "Event-Based Charging",
  "Session-Based Charging",
  "Volume-Based Charging",
  "Duration-Based Charging",
  "Unit-Based Charging",
  "Prepaid Charging",
  "Postpaid Charging",
  "Real-Time Charging",
  "Charging Architecture",
  "Charging Event Processing",

  // Rating Engine
  "Telecom Rating Engine",
  "Rating Engine Architecture",
  "Rating Rules",
  "Tariff Plans",
  "Rate Tables",
  "Destination-Based Rating",
  "Time-Based Rating",
  "Volume-Based Rating",
  "Event Rating",
  "Discount Management",
  "Promotional Charging",
  "Free Units and Allowances",
  "Rating Precision",
  "Rounding Rules",

  // Billing Systems
  "Telecom Billing Systems",
  "Billing Architecture",
  "Billing Cycles",
  "Bill Generation",
  "Bill Calculation",
  "Invoice Generation",
  "Recurring Charges",
  "One-Time Charges",
  "Usage-Based Charges",
  "Billing Adjustments",
  "Credit Adjustments",
  "Tax Calculation",
  "Proration",
  "Bill Correction",
  "Bill Recalculation",
  "Rebilling",

  // Prepaid and Postpaid
  "Prepaid Architecture",
  "Postpaid Architecture",
  "Prepaid vs Postpaid",
  "Account Balance Management",
  "Balance Reservation",
  "Balance Deduction",
  "Credit Limit Management",
  "Credit Control",
  "Mobile Recharge Processing",
  "Top-Up Management",
  "Balance Expiry",
  "Validity Management",
  "Grace Period Management",
  "Hybrid Prepaid and Postpaid Systems",

  // Mediation and Usage Records
  "Telecom Mediation Systems",
  "Call Detail Records (CDR)",
  "Event Data Records (EDR)",
  "CDR Generation",
  "CDR Collection",
  "CDR Normalization",
  "CDR Enrichment",
  "CDR Filtering",
  "CDR Aggregation",
  "CDR Validation",
  "CDR Duplicate Detection",
  "CDR Processing Pipelines",
  "CDR Batch Processing",
  "CDR Streaming Processing",
  "Failed and Rejected CDR Management",
  "Usage Record Reconciliation",

  // Revenue Assurance and Fraud
  "Revenue Assurance Fundamentals",
  "Telecom Revenue Leakage",
  "Revenue Reconciliation",
  "Usage-to-Billing Reconciliation",
  "Billing-to-Invoice Reconciliation",
  "Telecom Fraud Management",
  "Subscription Fraud",
  "SIM Box Fraud",
  "International Revenue Share Fraud",
  "Roaming Fraud",
  "Anomaly Detection",
  "Usage Pattern Monitoring",

  // Roaming and Interconnect
  "Domestic Roaming Architecture",
  "International Roaming Architecture",
  "Home Network vs Visited Network",
  "Roaming Agreements",
  "Transferred Account Procedure (TAP)",
  "Returned Account Procedure (RAP)",
  "Near Real-Time Roaming Data Exchange (NRTRDE)",
  "Inter-Operator Tariff (IOT)",
  "Wholesale Charging",
  "Interconnect Usage Records",
  "Interconnect Settlement",
  "Telecom Clearing Houses",
  "Roaming Revenue Sharing",

  // OSS
  "Operations Support Systems Architecture",
  "Network Management Systems",
  "Fault Management",
  "Configuration Management",
  "Performance Management",
  "Service Assurance",
  "Network Inventory",
  "Resource Management",
  "Service Fulfillment",
  "Service Activation",
  "OSS-BSS Integration",

  // Telecom Protocols and Signaling
  "Telecom Signaling Fundamentals",
  "SS7 Architecture",
  "SIGTRAN",
  "MAP Protocol",
  "CAMEL Application Part (CAP)",
  "Diameter Protocol",
  "Session Initiation Protocol (SIP)",
  "Real-Time Transport Protocol (RTP)",
  "Real-Time Transport Control Protocol (RTCP)",
  "GPRS Tunneling Protocol (GTP)",
  "HTTP Protocol",
  "HTTPS Protocol",
  "DNS",
  "DHCP",
  "TCP vs UDP",
  "Stream Control Transmission Protocol (SCTP)",
  "Telecom Signaling Flows",
  "Telecom Protocol Layers",

  // APIs and Integration
  "Telecom API Architecture",
  "REST APIs",
  "SOAP Web Services",
  "XML",
  "JSON",
  "API Gateway",
  "Service-to-Service Communication",
  "Synchronous Communication",
  "Asynchronous Communication",
  "Webhooks",
  "Message Queues",
  "Apache Kafka",
  "RabbitMQ",
  "Request-Response Patterns",
  "API Authentication",
  "API Authorization",
  "API Idempotency",
  "API Retry Mechanisms",
  "API Timeout Handling",

  // TM Forum Standards
  "TM Forum Introduction",
  "TeleManagement Forum Standards",
  "Business Process Framework (eTOM)",
  "Information Framework (SID)",
  "Application Framework (TAM)",
  "Open Digital Architecture (ODA)",
  "TM Forum Open APIs",
  "TMF620 Product Catalog Management API",
  "TMF622 Product Ordering API",
  "TMF629 Customer Management API",
  "TMF637 Product Inventory API",
  "TMF678 Customer Bill Management API",
  "TMF640 Service Activation and Configuration API",
  "TM Forum API Specifications",
  "TM Forum API Integration Patterns",

  // Database and Data Architecture
  "Telecom Database Architecture",
  "Customer Data Models",
  "Subscriber Data Models",
  "Account Data Models",
  "Billing Data Models",
  "Product Data Models",
  "Service Data Models",
  "CDR Data Storage",
  "Relational Databases",
  "Oracle Database",
  "PostgreSQL",
  "MySQL",
  "MongoDB",
  "Document Databases",
  "Database Partitioning",
  "Database Sharding",
  "Database Indexing",
  "Query Optimization",
  "Data Archival",
  "Data Retention Policies",
  "Data Consistency",
  "Distributed Transactions",

  // Distributed Systems and Architecture
  "Monolithic Architecture",
  "Microservices Architecture",
  "Service-Oriented Architecture (SOA)",
  "Event-Driven Architecture",
  "Distributed Systems Fundamentals",
  "Distributed Transactions",
  "Saga Pattern",
  "Circuit Breaker Pattern",
  "Retry and Exponential Backoff",
  "Message Ordering",
  "Eventual Consistency",
  "Caching Strategies",
  "High Availability",
  "Fault Tolerance",
  "Horizontal Scalability",
  "Vertical Scalability",
  "Service Discovery",
  "Distributed Service Communication",

  // 4G LTE and Charging
  "LTE Network Architecture",
  "Evolved Packet Core (EPC)",
  "Mobility Management Entity (MME)",
  "Serving Gateway (SGW)",
  "Packet Data Network Gateway (PGW)",
  "Home Subscriber Server (HSS)",
  "Policy and Charging Rules Function (PCRF)",
  "Policy and Charging Enforcement Function (PCEF)",
  "Gx Interface",
  "Gy Interface",
  "Sy Interface",
  "Diameter Signaling in LTE",
  "LTE Bearer Management",
  "LTE Data Session Establishment",
  "LTE Online Charging",
  "LTE Offline Charging",

  // 5G and Charging
  "5G Core Architecture",
  "5G Service-Based Architecture (SBA)",
  "Access and Mobility Management Function (AMF)",
  "Session Management Function (SMF)",
  "User Plane Function (UPF)",
  "Unified Data Management (UDM)",
  "Authentication Server Function (AUSF)",
  "Policy Control Function (PCF)",
  "Charging Function (CHF)",
  "Network Repository Function (NRF)",
  "Network Slice Selection Function (NSSF)",
  "Network Exposure Function (NEF)",
  "5G Service-Based Interfaces (SBI)",
  "HTTP/2 in 5G Core",
  "5G Charging Architecture",
  "5G Network Slicing",
  "5G Policy Control",

  // Cloud-Native Telecom
  "Cloud Computing in Telecommunications",
  "Private Cloud vs Public Cloud",
  "Virtual Network Functions (VNF)",
  "Cloud-Native Network Functions (CNF)",
  "Network Functions Virtualization (NFV)",
  "Software Defined Networking (SDN)",
  "Docker Fundamentals",
  "Kubernetes Fundamentals",
  "Kubernetes Pods",
  "Kubernetes Deployments",
  "Kubernetes StatefulSets",
  "Kubernetes Services",
  "Kubernetes Ingress",
  "Helm",
  "Service Mesh",
  "Autoscaling",
  "Cloud High Availability",
  "Telecom Cloud Infrastructure",

  // Security and Compliance
  "Telecom Security Fundamentals",
  "Subscriber Authentication",
  "SIM Authentication Algorithms",
  "Authentication and Key Agreement (AKA)",
  "Network Encryption",
  "Network Integrity Protection",
  "Telecom Network Security",
  "API Security",
  "OAuth 2.0",
  "Transport Layer Security (TLS)",
  "Data Privacy",
  "Role-Based Access Control (RBAC)",
  "Telecom Fraud Prevention",
  "Lawful Interception Fundamentals",
  "Subscriber Data Protection",
  "Audit Logging",
  "Telecom Regulatory Compliance",

  // Monitoring and Production Support
  "Telecom Application Monitoring",
  "Centralized Logging",
  "Application Metrics",
  "Distributed Tracing",
  "Prometheus",
  "Grafana",
  "ELK Stack",
  "OpenSearch",
  "Transaction Correlation IDs",
  "API Failure Troubleshooting",
  "Charging Failure Analysis",
  "CDR Processing Failure Analysis",
  "Database Performance Monitoring",
  "CPU and Memory Monitoring",
  "Production Incident Management",
  "Root Cause Analysis (RCA)",
  "Service Level Agreements (SLA)",
  "Service Availability Monitoring",

  // End-to-End Telecom Engineering
  "End-to-End Telecom BSS Architecture",
  "Customer Onboarding Workflow",
  "SIM Activation Workflow",
  "Mobile Data Session Workflow",
  "Voice Call Charging Workflow",
  "Prepaid Recharge Workflow",
  "Postpaid Billing Workflow",
  "Product Change Workflow",
  "Plan Migration Workflow",
  "Customer Suspension Workflow",
  "Customer Restoration Workflow",
  "Roaming Usage and Billing Workflow",
  "CDR-to-Invoice Lifecycle",
  "BSS-OSS-Network Integration",
  "End-to-End Transaction Tracing",
  "Telecom System Failure Scenarios",
  "Telecom Transaction Recovery",
  "Telecom Production Troubleshooting"
];


const styles = [
  { gradient: ["#0f2027", "#2c5364"], text: "#ffffff" }, // deep blue
  { gradient: ["#1e3c72", "#2a5298"], text: "#ffffff" }, // royal blue
  { gradient: ["#232526", "#414345"], text: "#ffffff" }, // dark grey
  { gradient: ["#000000", "#434343"], text: "#ffffff" }, // black fade
  { gradient: ["#141E30", "#243B55"], text: "#ffffff" }, // navy
  { gradient: ["#373B44", "#4286f4"], text: "#ffffff" }, // blue pop

  { gradient: ["#ff512f", "#dd2476"], text: "#ffffff" }, // orange pink
  { gradient: ["#f12711", "#f5af19"], text: "#000000" }, // fire
  { gradient: ["#fc466b", "#3f5efb"], text: "#ffffff" }, // pink blue
  { gradient: ["#ff7e5f", "#feb47b"], text: "#000000" }, // soft orange
  { gradient: ["#ff9966", "#ff5e62"], text: "#ffffff" }, // coral

  { gradient: ["#00c6ff", "#0072ff"], text: "#ffffff" }, // sky blue
  { gradient: ["#2193b0", "#6dd5ed"], text: "#000000" }, // aqua
  { gradient: ["#56ccf2", "#2f80ed"], text: "#ffffff" }, // fresh blue
  { gradient: ["#36d1dc", "#5b86e5"], text: "#ffffff" }, // cyan blue

  { gradient: ["#11998e", "#38ef7d"], text: "#000000" }, // green mint
  { gradient: ["#00b09b", "#96c93d"], text: "#000000" }, // fresh green
  { gradient: ["#134E5E", "#71B280"], text: "#ffffff" }, // forest
  { gradient: ["#76b852", "#8DC26F"], text: "#000000" }, // soft green

  { gradient: ["#8E2DE2", "#4A00E0"], text: "#ffffff" }, // purple
  { gradient: ["#DA22FF", "#9733EE"], text: "#ffffff" }, // neon purple
  { gradient: ["#654ea3", "#eaafc8"], text: "#000000" }, // lavender
  { gradient: ["#cc2b5e", "#753a88"], text: "#ffffff" }, // magenta

  { gradient: ["#ee9ca7", "#ffdde1"], text: "#000000" }, // soft pink
  { gradient: ["#fbd3e9", "#bb377d"], text: "#000000" }, // pastel
  { gradient: ["#ffecd2", "#fcb69f"], text: "#000000" }, // warm pastel

  { gradient: ["#3a1c71", "#d76d77"], text: "#ffffff" }, // dramatic
  { gradient: ["#42275a", "#734b6d"], text: "#ffffff" }, // dark purple
  { gradient: ["#bdc3c7", "#2c3e50"], text: "#ffffff" }, // silver dark
];
const getCurrentIndex = async() => {
    let counter = await Counter.findOne({name:"techJargonIndex"});
    if(!counter){
        counter = await Counter.create({name:"techJargonIndex",index:0});
    }
    return counter.index;
};

const incrementIndex = async() =>{
    await Counter.findOneAndUpdate(
        {name:"techJargonIndex"},
        {$inc:{index:1}},
        {returnDocument:"after",upsert:true}
    );
};

function escHtml(text = "") {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Send a Telegraph-backed Telegram post with optional topic banner photo and Instant View button.
 */
async function sendTelegraphPost({ channelId, topic, hook, telegraphUrl, imagePath }) {
  if (!token || !channelId) {
    throw new Error("TELEGRAM_BOT_API or TARGET_CHANNEL_ID is not configured.");
  }

  const bot = new TelegramBot(token, { polling: false });
  const canonicalUrl = (telegraphUrl || "").replace(/^https?:\/\/[^/]+/, "https://telegra.ph");
  const text = `📌 <b>${escHtml(topic)}</b>\n\n<i>${escHtml(hook)}</i>`;
  const replyMarkup = {
    inline_keyboard: [[
      { text: "📖 Read Instant View", url: canonicalUrl }
    ]]
  };

  if (imagePath && fs.existsSync(imagePath)) {
    try {
      const msg = await bot.sendPhoto(channelId, imagePath, {
        caption: text.slice(0, 1024),
        parse_mode: "HTML",
        reply_markup: replyMarkup,
      });
      return String(msg.message_id);
    } catch (err) {
      console.warn("[Telegram] sendPhoto failed, falling back to direct message:", err.message);
    }
  }

  const msg = await bot.sendMessage(channelId, text, {
    parse_mode: "HTML",
    reply_markup: replyMarkup,
  });
  return String(msg.message_id);
}

function drawCenteredWrappedText(ctx, text, canvasWidth, canvasHeight) {
  const maxWidth = canvasWidth - 100; // padding

  // 🔹 1. Auto font size
  let fontSize = 60;

  while (fontSize > 20) {
    ctx.font = `bold ${fontSize}px Arial`;
    if (ctx.measureText(text).width <= maxWidth) break;
    fontSize -= 2;
  }

  ctx.font = `bold ${fontSize}px Arial`;


  const words = text.split(" ");
  let lines = [];
  let currentLine = words[0];

  for (let i = 1; i < words.length; i++) {
    const testLine = currentLine + " " + words[i];
    const width = ctx.measureText(testLine).width;

    if (width < maxWidth) {
      currentLine = testLine;
    } else {
      lines.push(currentLine);
      currentLine = words[i];
    }
  }
  lines.push(currentLine)
  const lineHeight = fontSize + 10;
  const totalHeight = lines.length * lineHeight;
  const startY = canvasHeight / 2 - totalHeight / 2;

  ctx.textAlign = "center";

  lines.forEach((line, i) => {
    ctx.fillText(line, canvasWidth / 2, startY + i * lineHeight);
  });
}
app.get("/",(req,res)=>{
    res.send("healthy");
})
app.get("/send-next",async (req,res)=>{
    try {
        const currentTopicIndex = await getCurrentIndex();
        const topic = techJargons[currentTopicIndex];
        if(!topic){
            console.log("No more topics");
            return res.status(200).json({
                success: false,
                finished: true,
                message: "All topics have already been covered."
            });
        }

        const style = styles[Math.floor(Math.random() * styles.length)];
        const gradient = ctx.createLinearGradient(0,0,800,400);
        gradient.addColorStop(0,style.gradient[0]);
        gradient.addColorStop(1,style.gradient[1]);

        ctx.fillStyle = gradient;
        ctx.fillRect(0,0,800,400);

        ctx.fillStyle = style.text;
        ctx.font = "bold 50px Arial";
        ctx.textAlign = "center";
        if(ctx.measureText(topic).width <= 700){
            ctx.fillText(topic,400,200);
        }else{
            drawCenteredWrappedText(ctx,topic,800,400);
        }

        ctx.fillStyle = style.text;
        ctx.font = "bold 20px Arial";
        ctx.textAlign = "center";
        ctx.fillText(channelWatermark,400,350);

        const srcDir = path.join(__dirname, "src");
        if (!fs.existsSync(srcDir)) {
            fs.mkdirSync(srcDir, { recursive: true });
        }
        const imagePath = path.join(srcDir, `img-${currentTopicIndex}.png`);
        const buffer = canvas.toBuffer("image/png");
        fs.writeFileSync(imagePath, buffer);

        console.log(`[Pipeline] ▶ Topic [${currentTopicIndex + 1}/${techJargons.length}]: "${topic}"`);
        console.log("[Pipeline] ⏳ Generating hook and detailed explanation...");
        const [hook, explanation] = await Promise.all([
            generateHook(topic),
            generateDetailedExplanation(topic),
        ]);

        if(!explanation || !explanation.trim()){
            return res.status(500).json({ success: false, error: "Generated explanation was empty." });
        }

        const [imageUrl, telegraphToken] = await Promise.all([
            uploadImageToTelegraph(buffer),
            ensureTelegraphToken("TechJargonDecoded"),
        ]);

        console.log("[Pipeline] 📝 Publishing detailed article to Telegra.ph...");
        const telegraphUrl = await publishPage({
            token: telegraphToken,
            title: topic,
            hook,
            explanation,
            imageUrl,
        });
        console.log(`[Pipeline] ✅ Telegraph published: ${telegraphUrl}`);

        console.log(`[Pipeline] 📨 Sending Telegram Instant View post to ${targetChannelId}...`);
        const telegramMessageId = await sendTelegraphPost({
            channelId: targetChannelId,
            topic,
            hook,
            telegraphUrl,
            imagePath,
        });
        console.log(`[Pipeline] ✅ Telegram message sent (ID: ${telegramMessageId})`);

        await incrementIndex();

        return res.status(200).json({
            success: true,
            index: currentTopicIndex,
            topic,
            hook,
            telegraphUrl,
            telegramMessageId,
        });
    } catch (err) {
        console.error("[Pipeline] ❌ Error in /send-next:", err);
        return res.status(500).json({ success: false, error: err.message });
    }
});
app.listen(PORT,()=>{
    console.log("Listening on port: "+PORT);
});
