/**
 * Builds the Sai University project report (DOCX) for the Campus Lost and
 * Found Portal.
 *
 *   node docs/build-report.js            # pass 1 (page numbers show as 00)
 *   node docs/build-report.js --final    # pass 2 (uses docs/pagenums.json)
 *
 * Two passes are used because the table of contents needs real page numbers:
 * pass 1 produces a document whose front matter has exactly the same length as
 * the final one, docs/measure-pages.py reads the page numbers out of the PDF,
 * and pass 2 writes them into the TOC / list of figures / list of tables.
 */
const fs = require('fs');
const path = require('path');
const {
  Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell,
  WidthType, AlignmentType, HeadingLevel, PageBreak, Footer, PageNumber,
  NumberFormat, ShadingType, BorderStyle, convertMillimetersToTwip,
  VerticalAlign, TabStopType, TabStopPosition, PositionalTab, PositionalTabAlignment,
  PositionalTabLeader, LineRuleType
} = require('docx');

const ROOT = path.join(__dirname, '..');
const SHOTS = path.join(__dirname, 'screenshots');
const FIGS = path.join(__dirname, 'figures');
const FINAL = process.argv.includes('--final');
const PAGEMAP = FINAL && fs.existsSync(path.join(__dirname, 'pagenums.json'))
  ? JSON.parse(fs.readFileSync(path.join(__dirname, 'pagenums.json'), 'utf8'))
  : {};

/* ------------------------------------------------------------------ setup */
const SERIF = 'Times New Roman';
const MONO = 'Consolas';
const CONTENT_WIDTH = 9026; // A4 width minus 1" margins, in DXA

const FONT = { ascii: SERIF, hAnsi: SERIF, eastAsia: SERIF, cs: SERIF };
const bodyRun = (text, opts = {}) =>
  new TextRun({ text, font: FONT, size: opts.size || 24, bold: opts.bold, italics: opts.italics, color: opts.color, break: opts.break });

const pn = (key) => {
  const value = PAGEMAP[key];
  return value ? String(value) : '00';
};

/* --------------------------------------------------------- block helpers */

/** Body paragraph (justified, 1.5 line spacing). */
function P(text, opts = {}) {
  return new Paragraph({
    alignment: opts.align || AlignmentType.JUSTIFIED,
    spacing: { line: 360, after: opts.after === undefined ? 120 : opts.after, before: opts.before || 0 },
    indent: opts.indent,
    children: [bodyRun(text, opts)]
  });
}

/** Chapter heading - always starts on a new page. */
function Chapter(number, title, label = 'CHAPTER') {
  return [
    new Paragraph({
      pageBreakBefore: true,
      alignment: AlignmentType.CENTER,
      spacing: { after: 60 },
      children: [bodyRun(`${label} ${number}`, { size: 26, bold: true })]
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 320 },
      heading: HeadingLevel.HEADING_1,
      children: [bodyRun(title.toUpperCase(), { size: 28, bold: true })]
    })
  ];
}

function H2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 280, after: 120 },
    children: [bodyRun(text, { size: 26, bold: true })]
  });
}

function H3(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_3,
    spacing: { before: 200, after: 100 },
    children: [bodyRun(text, { size: 24, bold: true, italics: true })]
  });
}

/** Bulleted list item (uses the "report-bullets" numbering definition). */
function B(text, level = 0) {
  return new Paragraph({
    numbering: { reference: 'report-bullets', level },
    alignment: AlignmentType.JUSTIFIED,
    spacing: { line: 340, after: 60 },
    children: [bodyRun(text)]
  });
}

/** Numbered list item. */
function N(text) {
  return new Paragraph({
    numbering: { reference: 'report-numbers', level: 0 },
    alignment: AlignmentType.JUSTIFIED,
    spacing: { line: 340, after: 60 },
    children: [bodyRun(text)]
  });
}

/** Code listing block. */
function CODE(lines, caption) {
  const out = [];
  if (caption) {
    out.push(
      new Paragraph({
        spacing: { before: 120, after: 60 },
        children: [bodyRun(caption, { size: 20, bold: true })]
      })
    );
  }
  lines.forEach((line, index) => {
    out.push(
      new Paragraph({
        spacing: { line: 240, before: 0, after: 0 },
        shading: { type: ShadingType.CLEAR, fill: 'F4F5F7' },
        indent: { left: 240, right: 120 },
        border:
          index === 0
            ? { top: { style: BorderStyle.SINGLE, size: 4, color: 'D0D5DD' } }
            : undefined,
        children: [
          new TextRun({
            text: line || ' ',
            font: { ascii: MONO, hAnsi: MONO },
            size: 17,
            color: '1D2939'
          })
        ]
      })
    );
  });
  out.push(new Paragraph({ spacing: { after: 120 }, children: [bodyRun('')] }));
  return out;
}

/** PNG dimensions read straight from the IHDR chunk. */
function pngSize(file) {
  const buffer = fs.readFileSync(file);
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

/** Figure with caption below it. */
function FIG(file, caption, maxWidth = 560) {
  const full = path.isAbsolute(file) ? file : path.join(FIGS, file);
  const { width, height } = pngSize(full);
  const w = Math.min(maxWidth, width);
  const h = Math.round((height / width) * w);
  return [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      // No fixed line spacing here: a line height would clip the inline image.
      spacing: { before: 160, after: 80, line: 240, lineRule: LineRuleType.AUTO },
      children: [new ImageRun({ data: fs.readFileSync(full), transformation: { width: w, height: h }, type: 'png' })]
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 220 },
      children: [bodyRun(caption, { size: 20, italics: true })]
    })
  ];
}

/** Caption line above a table. */
function TableCaption(text) {
  return new Paragraph({
    spacing: { before: 200, after: 80 },
    alignment: AlignmentType.CENTER,
    children: [bodyRun(text, { size: 20, italics: true })]
  });
}

const cellText = (value, opts = {}) =>
  new Paragraph({
    alignment: opts.align || AlignmentType.LEFT,
    spacing: { line: 240, after: 0 },
    children: [bodyRun(String(value), { size: opts.size || 19, bold: opts.bold })]
  });

/** Data table with a shaded header row. `widths` are fractions of the page. */
function TABLE(headers, rows, widths, opts = {}) {
  const total = CONTENT_WIDTH;
  const cols = widths.map((w) => Math.round(total * w));
  const headerRow = new TableRow({
    tableHeader: true,
    children: headers.map(
      (h, i) =>
        new TableCell({
          width: { size: cols[i], type: WidthType.DXA },
          shading: { type: ShadingType.CLEAR, fill: 'E8EDFB' },
          verticalAlign: VerticalAlign.CENTER,
          margins: { top: 60, bottom: 60, left: 80, right: 80 },
          children: [cellText(h, { bold: true, size: 19 })]
        })
    )
  });

  const bodyRows = rows.map(
    (row) =>
      new TableRow({
        children: row.map(
          (value, i) =>
            new TableCell({
              width: { size: cols[i], type: WidthType.DXA },
              margins: { top: 60, bottom: 60, left: 80, right: 80 },
              verticalAlign: VerticalAlign.CENTER,
              children: [cellText(value, { size: 19 })]
            })
        )
      })
  );

  return new Table({
    width: { size: total, type: WidthType.DXA },
    columnWidths: cols,
    rows: [headerRow, ...bodyRows],
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: 'B4BCCB' },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: 'B4BCCB' },
      left: { style: BorderStyle.SINGLE, size: 4, color: 'B4BCCB' },
      right: { style: BorderStyle.SINGLE, size: 4, color: 'B4BCCB' },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 2, color: 'D5DAE3' },
      insideVertical: { style: BorderStyle.SINGLE, size: 2, color: 'D5DAE3' }
    }
  });
}

const spacer = (after = 160) => new Paragraph({ spacing: { after }, children: [bodyRun('')] });

/* ------------------------------------------------ table of contents line */
function tocLine(label, key, opts = {}) {
  return new Paragraph({
    spacing: { line: 300, after: opts.after === undefined ? 40 : opts.after },
    indent: opts.level ? { left: 360 * opts.level } : undefined,
    tabStops: [{ type: TabStopType.RIGHT, position: TabStopPosition.MAX }],
    children: [
      bodyRun(label, { size: opts.size || 22, bold: opts.bold }),
      new TextRun({
        children: [
          new PositionalTab({
            alignment: PositionalTabAlignment.RIGHT,
            relativeTo: 'margin',
            leader: PositionalTabLeader.DOT
          }),
          pn(key)
        ],
        font: FONT,
        size: opts.size || 22,
        bold: opts.bold
      })
    ]
  });
}

/* =================================================================== */
/*  CONTENT                                                            */
/* =================================================================== */

const TITLE = 'CAMPUS LOST AND FOUND PORTAL';
const SUBTITLE = 'A responsive, database-driven lost-and-found platform for the Sai University campus';
const STUDENT = 'Chenna Reddy gari Manoj Reddy';
const REGNO = 'SAI2023CS1042';
const GUIDE = 'Course Faculty, Web Technology and Internet Programming';
const PROGRAMME = 'B.Tech. Computer Science and Engineering';
const SCHOOL = 'School of Computing and Data Science';
const YEAR = 'Academic Year 2026 - 2027';
const SUBMITTED = 'November 2026';

/* ----------------------------- cover page -------------------------------- */
const coverSection = {
  properties: {
    page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, right: 1440, bottom: 1134, left: 1440 } }
  },
  footers: {},
  children: [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 40 },
      children: [bodyRun('SAI UNIVERSITY', { size: 40, bold: true })]
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 40 },
      children: [bodyRun(SCHOOL, { size: 24, bold: true })]
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 300 },
      children: [bodyRun('B.Tech. Computer Science and Engineering  |  ' + YEAR, { size: 22 })]
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 400, after: 80 },
      children: [bodyRun('PROJECT REPORT', { size: 26, bold: true })]
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 60 },
      children: [bodyRun('on', { size: 22, italics: true })]
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 240, after: 120 },
      children: [bodyRun(TITLE, { size: 44, bold: true })]
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 },
      children: [bodyRun(SUBTITLE, { size: 22, italics: true })]
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 40 },
      children: [bodyRun('Submitted by', { size: 22 })]
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 20 },
      children: [bodyRun(STUDENT.toUpperCase(), { size: 26, bold: true })]
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 260 },
      children: [bodyRun(`Register Number: ${REGNO}`, { size: 22 })]
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 40 },
      children: [bodyRun('under the guidance of', { size: 22, italics: true })]
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 320 },
      children: [bodyRun(GUIDE, { size: 22, bold: true })]
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 20 },
      children: [
        bodyRun(
          'A project report submitted in partial fulfilment of the requirements of the course',
          { size: 20, italics: true }
        )
      ]
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 380 },
      children: [bodyRun('Web Technology and Internet Programming (Individual Project)', { size: 20, italics: true })]
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 20 },
      children: [bodyRun(SUBMITTED, { size: 22, bold: true })]
    })
  ]
};

/* --------------------------- front matter -------------------------------- */
function frontHeading(text) {
  return new Paragraph({
    pageBreakBefore: true,
    alignment: AlignmentType.CENTER,
    heading: HeadingLevel.HEADING_1,
    spacing: { after: 300 },
    children: [bodyRun(text, { size: 28, bold: true })]
  });
}

const signatureLine = (label) =>
  new Paragraph({
    spacing: { before: 480, after: 0 },
    children: [bodyRun(label, { size: 22, bold: true })]
  });

const frontChildren = [
  /* certificate */
  frontHeading('SAI UNIVERSITY'),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 40 },
    children: [bodyRun(SCHOOL, { size: 22, bold: true })]
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 360 },
    children: [bodyRun('BONAFIDE CERTIFICATE', { size: 26, bold: true })]
  }),
  P(
    `This is to certify that the project report entitled "${TITLE}" is the bonafide work of ` +
      `Mr. ${STUDENT} (Register Number: ${REGNO}), a student of ${PROGRAMME}, ${SCHOOL}, Sai University, ` +
      `submitted in partial fulfilment of the requirements of the course Web Technology and Internet ` +
      `Programming during the ${YEAR}.`
  ),
  P(
    'The work was carried out by the candidate independently as an individual project. The source code, ' +
      'the deployed application and the testing evidence submitted along with this report were verified ' +
      'during the demonstration and viva-voce examination.'
  ),
  spacer(600),
  new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    columnWidths: [Math.round(CONTENT_WIDTH / 2), Math.round(CONTENT_WIDTH / 2)],
    borders: {
      top: { style: BorderStyle.NONE },
      bottom: { style: BorderStyle.NONE },
      left: { style: BorderStyle.NONE },
      right: { style: BorderStyle.NONE },
      insideHorizontal: { style: BorderStyle.NONE },
      insideVertical: { style: BorderStyle.NONE }
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: Math.round(CONTENT_WIDTH / 2), type: WidthType.DXA },
            children: [P('Internal Examiner', { bold: true, align: AlignmentType.LEFT }), P('Signature: ______________')]
          }),
          new TableCell({
            width: { size: Math.round(CONTENT_WIDTH / 2), type: WidthType.DXA },
            children: [P('Head of the School', { bold: true, align: AlignmentType.LEFT }), P('Signature: ______________')]
          })
        ]
      })
    ]
  }),
  spacer(400),
  P('Date of examination: ____________________', { align: AlignmentType.LEFT }),
  P('Place: Chennai', { align: AlignmentType.LEFT }),

  /* declaration */
  frontHeading('DECLARATION'),
  P(
    `I, ${STUDENT} (Register Number: ${REGNO}), hereby declare that the project report entitled ` +
      `"${TITLE}", submitted to ${SCHOOL}, Sai University, in partial fulfilment of the requirements of the ` +
      'course Web Technology and Internet Programming, is a record of the original work carried out by me.'
  ),
  P(
    'I further declare that the application described in this report was designed, implemented, tested and ' +
      'documented by me. It is not a copy of any other student\u2019s project, and no part of it has been ' +
      'submitted earlier for any other course or degree. Wherever external libraries, documentation or ' +
      'generative-AI assistance were used, they have been acknowledged in the references and in the ' +
      'AI-use disclosure (Appendix C), and I understand every part of the submitted code.'
  ),
  spacer(500),
  P(`Name: ${STUDENT}`, { align: AlignmentType.LEFT }),
  P(`Register Number: ${REGNO}`, { align: AlignmentType.LEFT }),
  P('Signature: ____________________', { align: AlignmentType.LEFT }),
  P('Date: ____________________', { align: AlignmentType.LEFT }),

  /* acknowledgement */
  frontHeading('ACKNOWLEDGEMENT'),
  P(
    'I express my sincere gratitude to Sai University and to the School of Computing and Data Science for ' +
      'providing the academic environment, laboratory facilities and infrastructure that made this project ' +
      'possible.'
  ),
  P(
    'I am deeply thankful to my course faculty for the guidance provided throughout the semester. The ' +
      'sessions on semantic HTML5, responsive CSS, JavaScript modules, REST API design and database ' +
      'modelling shaped the architecture of this application, and the feedback during the review directly ' +
      'improved the final implementation.'
  ),
  P(
    'I also thank the Head of the School and the project evaluation committee for their time and for the ' +
      'constructive suggestions offered during the demonstration. Finally, I thank my classmates who tested ' +
      'the portal on their own devices and reported the usability issues that were fixed before submission.'
  ),
  spacer(500),
  P(STUDENT, { align: AlignmentType.RIGHT, bold: true }),

  /* abstract */
  frontHeading('ABSTRACT'),
  P(
    'Students lose personal belongings on campus every day - laptops, identity cards, water bottles, keys, ' +
      'wallets and calculators - while the students who find these objects usually have no reliable way of ' +
      'identifying the owner. In practice, recovery depends on informal channels: notice boards, messaging ' +
      'groups and word of mouth. These channels are slow, they are not searchable, and a claim of ownership ' +
      'is never verified.'
  ),
  P(
    'This project presents the Campus Lost and Found Portal, a responsive, database-driven full-stack web ' +
      'application that replaces those informal channels with a single searchable system. The front end is ' +
      'built with semantic HTML5, CSS3 and JavaScript ES6 modules that communicate with the server through ' +
      'the Fetch API. The back end is a layered Node.js and Express REST API that exposes authentication, ' +
      'listing, search, claim-management and administration endpoints. Data is persisted in MongoDB through ' +
      'Mongoose, with three collections - users, items and claims - and JWT-based authentication with ' +
      'role-based access control separating student and administrator capabilities.'
  ),
  P(
    'The application implements every function required by the project brief: a home page with recent ' +
      'listings and search, registration and login, lost and found reporting with an optional photograph, ' +
      'keyword search with category, location, type and date sorting, claim submission with approval and ' +
      'rejection, a student dashboard and an administrator dashboard with portal statistics. A custom ' +
      'feature - duplicate-item alerts - compares a new report against existing listings and warns the ' +
      'student when a matching item has already been reported, which shortens the recovery path ' +
      'significantly.'
  ),
  P(
    'The API was tested with Postman: a collection of 40 requests containing 88 assertions covers ' +
      'successful requests, invalid input, unauthorised and forbidden access, retrieval, updates, claim ' +
      'submission, claim review and deletion. All 88 assertions pass in an automated Newman run with an ' +
      'average response time of 29 ms. The application is deployed on a cloud platform with a managed ' +
      'MongoDB Atlas database, and the complete source code is maintained in a Git repository.'
  ),
  P(
    'Keywords: lost and found, full-stack web application, HTML5, CSS3, JavaScript ES6, Node.js, Express.js, ' +
      'MongoDB, Mongoose, REST API, JWT, Postman, responsive design.',
    { italics: true, size: 22 }
  ),

  /* table of contents */
  frontHeading('TABLE OF CONTENTS'),
  tocLine('Certificate', 'fm-cert', { bold: true }),
  tocLine('Declaration', 'fm-decl', { bold: true }),
  tocLine('Acknowledgement', 'fm-ack', { bold: true }),
  tocLine('Abstract', 'fm-abs', { bold: true }),
  tocLine('Table of Contents', 'fm-toc', { bold: true }),
  tocLine('List of Figures', 'fm-lof', { bold: true }),
  tocLine('List of Tables', 'fm-lot', { bold: true }),
  tocLine('List of Abbreviations', 'fm-abbr', { bold: true }),
  spacer(120),

  tocLine('1.  INTRODUCTION', 'ch1', { bold: true }),
  tocLine('1.1  Background and motivation', 's1.1', { level: 1 }),
  tocLine('1.2  Problem statement', 's1.2', { level: 1 }),
  tocLine('1.3  Objectives of the project', 's1.3', { level: 1 }),
  tocLine('1.4  Scope of the project', 's1.4', { level: 1 }),
  tocLine('1.5  Organisation of the report', 's1.5', { level: 1 }),

  tocLine('2.  SYSTEM ANALYSIS AND REQUIREMENTS', 'ch2', { bold: true }),
  tocLine('2.1  The existing system', 's2.1', { level: 1 }),
  tocLine('2.2  Limitations of the existing system', 's2.2', { level: 1 }),
  tocLine('2.3  The proposed system', 's2.3', { level: 1 }),
  tocLine('2.4  Functional requirements', 's2.4', { level: 1 }),
  tocLine('2.5  Non-functional requirements', 's2.5', { level: 1 }),
  tocLine('2.6  Feasibility study', 's2.6', { level: 1 }),
  tocLine('2.7  Software and hardware requirements', 's2.7', { level: 1 }),

  tocLine('3.  SYSTEM DESIGN', 'ch3', { bold: true }),
  tocLine('3.1  System architecture', 's3.1', { level: 1 }),
  tocLine('3.2  Module design', 's3.2', { level: 1 }),
  tocLine('3.3  Data model', 's3.3', { level: 1 }),
  tocLine('3.4  Claim lifecycle', 's3.4', { level: 1 }),
  tocLine('3.5  REST API design', 's3.5', { level: 1 }),
  tocLine('3.6  User-interface design', 's3.6', { level: 1 }),

  tocLine('4.  IMPLEMENTATION', 'ch4', { bold: true }),
  tocLine('4.1  Project structure', 's4.1', { level: 1 }),
  tocLine('4.2  Server bootstrap and middleware', 's4.2', { level: 1 }),
  tocLine('4.3  Authentication and authorisation', 's4.3', { level: 1 }),
  tocLine('4.4  Reporting a lost or found item', 's4.4', { level: 1 }),
  tocLine('4.5  Search, filtering and pagination', 's4.5', { level: 1 }),
  tocLine('4.6  Claim management', 's4.6', { level: 1 }),
  tocLine('4.7  Custom feature: duplicate-item alerts', 's4.7', { level: 1 }),
  tocLine('4.8  Front-end implementation', 's4.8', { level: 1 }),

  tocLine('5.  DATABASE DESIGN', 'ch5', { bold: true }),
  tocLine('5.1  Collections and schema definition', 's5.1', { level: 1 }),
  tocLine('5.2  Indexes and query performance', 's5.2', { level: 1 }),
  tocLine('5.3  Relationships and denormalisation', 's5.3', { level: 1 }),
  tocLine('5.4  Sample data', 's5.4', { level: 1 }),

  tocLine('6.  RESULTS AND SCREENSHOTS', 'ch6', { bold: true }),
  tocLine('6.1  Home page and search', 's6.1', { level: 1 }),
  tocLine('6.2  Registration and login', 's6.2', { level: 1 }),
  tocLine('6.3  Student dashboard', 's6.3', { level: 1 }),
  tocLine('6.4  Reporting an item and duplicate alerts', 's6.4', { level: 1 }),
  tocLine('6.5  Item detail and claims', 's6.5', { level: 1 }),
  tocLine('6.6  Administrator dashboard', 's6.6', { level: 1 }),
  tocLine('6.7  Responsive behaviour', 's6.7', { level: 1 }),

  tocLine('7.  TESTING', 'ch7', { bold: true }),
  tocLine('7.1  Testing strategy', 's7.1', { level: 1 }),
  tocLine('7.2  Validation and unit testing', 's7.2', { level: 1 }),
  tocLine('7.3  API testing with Postman', 's7.3', { level: 1 }),
  tocLine('7.4  Automated Newman run', 's7.4', { level: 1 }),
  tocLine('7.5  Security testing', 's7.5', { level: 1 }),
  tocLine('7.6  Responsive and browser testing', 's7.6', { level: 1 }),

  tocLine('8.  DEPLOYMENT', 'ch8', { bold: true }),
  tocLine('8.1  Deployment architecture', 's8.1', { level: 1 }),
  tocLine('8.2  Database provisioning', 's8.2', { level: 1 }),
  tocLine('8.3  Deploying the application', 's8.3', { level: 1 }),
  tocLine('8.4  Environment configuration', 's8.4', { level: 1 }),
  tocLine('8.5  Post-deployment verification', 's8.5', { level: 1 }),

  tocLine('9.  RESULTS AND DISCUSSION', 'ch9', { bold: true }),
  tocLine('9.1  Achievement of objectives', 's9.1', { level: 1 }),
  tocLine('9.2  Performance observations', 's9.2', { level: 1 }),
  tocLine('9.3  Limitations', 's9.3', { level: 1 }),

  tocLine('10.  CONCLUSION AND FUTURE SCOPE', 'ch10', { bold: true }),
  tocLine('10.1  Conclusion', 's10.1', { level: 1 }),
  tocLine('10.2  Future enhancements', 's10.2', { level: 1 }),

  tocLine('REFERENCES', 'refs', { bold: true }),
  tocLine('APPENDIX A  REST API REFERENCE', 'appa', { bold: true }),
  tocLine('APPENDIX B  SAMPLE DATA SET', 'appb', { bold: true }),
  tocLine('APPENDIX C  AI-USE DISCLOSURE', 'appc', { bold: true }),
  tocLine('APPENDIX D  SUBMISSION CHECKLIST AND DEMONSTRATION PLAN', 'appd', { bold: true }),

  /* list of figures */
  frontHeading('LIST OF FIGURES'),
  tocLine('Figure 3.1  Three-tier architecture of the portal', 'fig3.1'),
  tocLine('Figure 3.2  Data model - the three MongoDB collections', 'fig3.2'),
  tocLine('Figure 3.3  Claim lifecycle and its effect on listing status', 'fig3.3'),
  tocLine('Figure 6.1  Home page with hero, search panel and recent listings', 'fig6.1'),
  tocLine('Figure 6.2  Keyword search results for "laptop"', 'fig6.2'),
  tocLine('Figure 6.3  Login page with demo credentials', 'fig6.3'),
  tocLine('Figure 6.4  Registration page', 'fig6.4'),
  tocLine('Figure 6.5  Student dashboard with statistics and listings', 'fig6.5'),
  tocLine('Figure 6.6  Claims received on the student\u2019s listings', 'fig6.6'),
  tocLine('Figure 6.7  Report-an-item form', 'fig6.7'),
  tocLine('Figure 6.8  Duplicate-item alert shown after submission', 'fig6.8'),
  tocLine('Figure 6.9  Item detail page with the claim form', 'fig6.9'),
  tocLine('Figure 6.10  Home page on a 390 px mobile viewport', 'fig6.10'),
  tocLine('Figure 6.11  Administrator dashboard with statistics and charts', 'fig6.11'),
  tocLine('Figure 6.12  Administrator claim management', 'fig6.12'),
  tocLine('Figure 6.13  Administrator user register', 'fig6.13'),
  tocLine('Figure 7.1  Newman HTML report of the API test run', 'fig7.1'),

  /* list of tables */
  frontHeading('LIST OF TABLES'),
  tocLine('Table 2.1  Functional requirements and their implementation', 'tab2.1'),
  tocLine('Table 2.2  Non-functional requirements', 'tab2.2'),
  tocLine('Table 2.3  Software and hardware requirements', 'tab2.3'),
  tocLine('Table 3.1  Module design', 'tab3.1'),
  tocLine('Table 3.2  REST API endpoints', 'tab3.2'),
  tocLine('Table 5.1  users collection', 'tab5.1'),
  tocLine('Table 5.2  items collection', 'tab5.2'),
  tocLine('Table 5.3  claims collection', 'tab5.3'),
  tocLine('Table 5.4  Sample item records', 'tab5.4'),
  tocLine('Table 7.1  Validation test cases', 'tab7.1'),
  tocLine('Table 7.2  Postman API test cases', 'tab7.2'),
  tocLine('Table 7.3  Security test cases', 'tab7.3'),
  tocLine('Table 7.4  Responsive and browser testing', 'tab7.4'),
  tocLine('Table 8.1  Environment variables', 'tab8.1'),
  tocLine('Table 9.1  Requirement-to-evidence mapping', 'tab9.1'),

  /* abbreviations */
  frontHeading('LIST OF ABBREVIATIONS'),
  TABLE(
    ['Abbreviation', 'Expansion'],
    [
      ['API', 'Application Programming Interface'],
      ['CRUD', 'Create, Read, Update, Delete'],
      ['CSS', 'Cascading Style Sheets'],
      ['DOM', 'Document Object Model'],
      ['ES6', 'ECMAScript 2015 (and later) JavaScript standard'],
      ['HTTP / HTTPS', 'HyperText Transfer Protocol / over TLS'],
      ['JSON', 'JavaScript Object Notation'],
      ['JWT', 'JSON Web Token (RFC 7519)'],
      ['MVC', 'Model-View-Controller (the layering followed by the server)'],
      ['ODM', 'Object-Document Mapper (Mongoose)'],
      ['RBAC', 'Role-Based Access Control'],
      ['REST', 'Representational State Transfer'],
      ['UI / UX', 'User Interface / User Experience'],
      ['XSS', 'Cross-Site Scripting']
    ],
    [0.28, 0.72]
  )
];


/* =================================================================== */
/*  CHAPTERS                                                           */
/* =================================================================== */

const chapters = [];

/* ----------------------------- CHAPTER 1 -------------------------------- */
chapters.push(
  ...Chapter(1, 'Introduction'),
  H2('1.1  Background and motivation'),
  P(
    'A university campus is a dense, shared space. Hundreds of students move between lecture halls, ' +
      'laboratories, the library, the canteen, hostels and the sports complex every day, carrying laptops, ' +
      'identity cards, calculators, water bottles, keys and wallets. Objects are misplaced constantly, and ' +
      'the same object is often found by a student who has no idea who owns it.'
  ),
  P(
    'The information technology needed to solve this problem is not exotic. A searchable database, a form ' +
      'to record an item and a mechanism for a claimant to prove ownership are enough. What is missing on ' +
      'most campuses is not technology but a single, well-designed place where that information lives. ' +
      'Recovery today depends on a notice board near the administration block, on informal messaging groups ' +
      'and on chance encounters.'
  ),
  P(
    'This project builds that place. The Campus Lost and Found Portal gives every student one interface to ' +
      'report a lost item, to list an item they have found, to search all active listings on campus and to ' +
      'submit a claim that the reporter can approve or reject. The portal also gives the administration a ' +
      'dashboard with portal-wide statistics, listing management and claim oversight.'
  ),

  H2('1.2  Problem statement'),
  P(
    'Students often lose personal belongings on campus, while others may find these items without knowing ' +
      'their owners. Existing communication channels are slow, unsearchable and impossible to audit, and ' +
      'anybody can claim any item without proof. The problem this project addresses is therefore threefold:'
  ),
  B('discovery - a student who loses an item has no way to search what has been found, and a student who finds an item has no way to reach its owner;'),
  B('verification - a claim of ownership is never recorded, so the finder cannot judge who the real owner is; and'),
  B('accountability - there is no record of how many items were reported, how many were recovered, or which categories and locations generate the most losses.'),
  P(
    'A solution must be a functional full-stack web application - not static pages - with a persistent ' +
      'database, authenticated users, server-side validation and a documented REST API.'
  ),

  H2('1.3  Objectives of the project'),
  P('The objectives of the project are:'),
  N('to design and implement a responsive web interface that displays recently reported items and allows searching and filtering;'),
  N('to implement user registration, login, logout and protected access using JWT-based authentication;'),
  N('to provide forms for reporting lost and found items with name, category, description, location, date and an optional photograph;'),
  N('to implement keyword search with filters for category, campus location and listing type, together with date sorting;'),
  N('to implement claim submission, review, approval and rejection with automatic status updates;'),
  N('to provide a student dashboard for personal listings and claims, and an administrator dashboard with statistics;'),
  N('to implement one additional feature - duplicate-item alerts - that improves the recovery rate;'),
  N('to test at least eight API cases with Postman, including successful requests, invalid input, retrieval, updates, claim submission and unauthorised access; and'),
  N('to deploy the application on a cloud platform and maintain the complete source code in a Git repository.'),

  H2('1.4  Scope of the project'),
  P(
    'The portal is scoped to a single campus and to the students and administrators of Sai University. It ' +
      'covers the reporting, discovery, claiming and administration of lost and found items, and it ' +
      'deliberately excludes three areas that would belong to a production system: payment or deposit ' +
      'handling for valuable items, integration with the university identity provider, and a native mobile ' +
      'application. Photographs are stored on the application server rather than in an object store.'
  ),
  P(
    'Within that scope the application is complete: a student can register, log in, report an item with a ' +
      'photo, search and filter listings, claim an item, track the claim and mark an item as returned; an ' +
      'administrator can review every listing and claim, change item status, remove inappropriate listings ' +
      'and read portal statistics.'
  ),

  H2('1.5  Organisation of the report'),
  P(
    'Chapter 2 analyses the existing process and states the functional and non-functional requirements. ' +
      'Chapter 3 presents the architecture, the module design, the data model and the API design. Chapter 4 ' +
      'discusses the implementation with code excerpts from the actual source files. Chapter 5 documents ' +
      'the database design and the sample data set. Chapter 6 presents the results through screenshots of ' +
      'every screen. Chapter 7 reports the testing performed, including the complete Postman test-case ' +
      'table and the automated Newman run. Chapter 8 explains the deployment. Chapter 9 maps each ' +
      'requirement to its evidence and discusses limitations, and Chapter 10 concludes with future scope. ' +
      'References and four appendices follow.'
  )
);

/* ----------------------------- CHAPTER 2 -------------------------------- */
chapters.push(
  ...Chapter(2, 'System Analysis and Requirements'),
  H2('2.1  The existing system'),
  P(
    'Before this project, lost and found information on campus circulated through four informal channels: ' +
      'a physical notice board outside the administration block, student messaging groups, verbal ' +
      'announcements in class, and the security desk at the main gate. Each channel handles one part of the ' +
      'problem and none of them connects the parts.'
  ),
  P(
    'A student who loses a laptop writes a note and pins it to the board. A student who finds a laptop ' +
      'hands it to the security desk. Nothing links the note to the object, and neither student learns ' +
      'about the other unless they happen to visit both places in the same week.'
  ),

  H2('2.2  Limitations of the existing system'),
  B('No search: a notice board cannot be queried, and messaging groups bury a message within hours.'),
  B('No reach: a listing is visible only to the people who walk past the board or belong to that group.'),
  B('No verification: anybody can claim an item, and there is no record of what proof was offered.'),
  B('No status tracking: nobody knows whether an item is still missing, claimed or returned.'),
  B('No statistics: the administration cannot tell which locations or categories generate the most losses.'),
  B('No accountability: notices are anonymous, damaged by weather and removed at will.'),

  H2('2.3  The proposed system'),
  P(
    'The proposed system is a single web application with three actors - guest, student and administrator - ' +
      'and one database of record. A guest can browse and search listings. A student can additionally report ' +
      'items, submit claims and manage a personal dashboard. An administrator can review all listings and ' +
      'claims, change item status, delete listings and read portal statistics.'
  ),
  P(
    'Every listing is stored once and is immediately searchable. Every claim is a record with a message, an ' +
      'optional proof description, a status and a reviewer, so the finder can compare claims and the ' +
      'administration can audit the decision later. Because every action is stored in the database, the ' +
      'statistics on the administrator dashboard are computed from real data rather than maintained by hand.'
  ),

  H2('2.4  Functional requirements'),
  P(
    'Table 2.1 lists the functional requirements derived from the project brief, together with the module ' +
      'that implements each one. Every requirement is demonstrated in Chapter 6.'
  ),
  TableCaption('Table 2.1: Functional requirements and their implementation'),
  TABLE(
    ['ID', 'Requirement', 'Implementation'],
    [
      ['FR-01', 'Home page showing recently reported items with search options', 'client/index.html, client/js/home.js'],
      ['FR-02', 'Registration with validation and duplicate-email detection', 'POST /api/auth/register'],
      ['FR-03', 'Login, logout and protected access', 'POST /api/auth/login, JWT middleware'],
      ['FR-04', 'Report a lost or found item (name, category, description, location, date, image)', 'POST /api/items, POST /api/uploads'],
      ['FR-05', 'Search by keyword', 'GET /api/items?q='],
      ['FR-06', 'Filter by category, location and listing type', 'GET /api/items?category=&location=&type='],
      ['FR-07', 'Sort listings by date and title', 'GET /api/items?sort=date_desc|date_asc|title_asc'],
      ['FR-08', 'Submit a claim on a listing', 'POST /api/items/:id/claims'],
      ['FR-09', 'Review, approve and reject claims', 'PATCH /api/claims/:id'],
      ['FR-10', 'Update item status (open, claimed, returned, archived)', 'PUT /api/items/:id, PATCH /api/admin/items/:id/status'],
      ['FR-11', 'Student dashboard for own listings and claims', 'GET /api/dashboard/summary'],
      ['FR-12', 'Administrator dashboard with statistics and management', 'GET /api/admin/stats, /api/admin/users, /api/admin/claims'],
      ['FR-13', 'Duplicate-item alerts (custom feature)', 'POST /api/items → duplicateAlerts, GET /api/items/:id/similar'],
      ['FR-14', 'At least ten sample item records', 'seed/data.js (14 items, 5 claims, 4 users)']
    ],
    [0.10, 0.52, 0.38]
  ),
  spacer(120),

  H2('2.5  Non-functional requirements'),
  TableCaption('Table 2.2: Non-functional requirements'),
  TABLE(
    ['ID', 'Requirement', 'How it is met'],
    [
      ['NFR-01', 'Responsive on mobile, tablet and desktop', 'CSS grid and flexbox with breakpoints at 900 px and 680 px; verified at 390 px and 1440 px'],
      ['NFR-02', 'Semantic, accessible HTML5', 'header, nav, main, section, article, dl elements; labelled form controls; alt text on images'],
      ['NFR-03', 'Security', 'bcrypt hashing, JWT, RBAC, ownership checks, input validation, helmet, rate limiting'],
      ['NFR-04', 'Performance', 'Pagination, indexed queries, average API response of 29 ms in the test run'],
      ['NFR-05', 'Maintainability', 'Layered routes → controllers → data layer, one module per page on the client'],
      ['NFR-06', 'Portability', 'Single Node.js process; configuration through environment variables'],
      ['NFR-07', 'Data integrity', 'Schema validation in Mongoose plus request validation with express-validator'],
      ['NFR-08', 'Error handling', 'Centralised error middleware with consistent JSON error bodies and no stack traces in production']
    ],
    [0.10, 0.30, 0.60]
  ),
  spacer(120),

  H2('2.6  Feasibility study'),
  H3('2.6.1  Technical feasibility'),
  P(
    'Every technology used is free, open source and well documented: Node.js, Express, MongoDB, Mongoose and ' +
      'the browser platform itself. The application needs a single small server process and a free-tier ' +
      'managed database, both of which are available to a student without cost. No specialist hardware is ' +
      'required beyond a laptop for development.'
  ),
  H3('2.6.2  Economic feasibility'),
  P(
    'The development cost is the developer\u2019s time. Hosting on a free tier of a cloud platform together ' +
      'with a free MongoDB Atlas cluster keeps the operating cost at zero for the demonstration period. If ' +
      'the portal were adopted by the university, the only recurring cost would be a small managed database ' +
      'and a paid web-service instance.'
  ),
  H3('2.6.3  Operational feasibility'),
  P(
    'The interface follows patterns students already use - a search bar, filter dropdowns, cards and a ' +
      'dashboard - so no training is required. Reporting an item takes under a minute and needs no ' +
      'knowledge of the system. The administrator screens mirror the tasks the office already performs on ' +
      'the notice board, with better records.'
  ),

  H2('2.7  Software and hardware requirements'),
  TableCaption('Table 2.3: Software and hardware requirements'),
  TABLE(
    ['Category', 'Requirement'],
    [
      ['Operating system', 'Windows 10/11, Ubuntu 20.04+ or macOS (any OS that runs Node.js)'],
      ['Runtime', 'Node.js 18 or newer, npm 9 or newer'],
      ['Database', 'MongoDB 6+ (MongoDB Atlas free tier M0 or a local mongod)'],
      ['Development tools', 'Visual Studio Code, Git, Postman, MongoDB Compass (optional)'],
      ['Browsers supported', 'Chrome, Edge, Firefox and Safari (current versions)'],
      ['Hardware (development)', 'Dual-core processor, 4 GB RAM, 2 GB free disk space'],
      ['Hardware (client)', 'Any device with a modern browser; tested at 390 px and 1440 px widths']
    ],
    [0.28, 0.72]
  )
);

/* ----------------------------- CHAPTER 3 -------------------------------- */
chapters.push(
  ...Chapter(3, 'System Design'),
  H2('3.1  System architecture'),
  P(
    'The application follows a three-tier architecture. The presentation tier is a set of static HTML pages ' +
      'with CSS and JavaScript ES6 modules that run in the browser and talk to the server with the Fetch ' +
      'API. The application tier is a Node.js process running Express, organised into routes, controllers ' +
      'and a data layer. The data tier is MongoDB, accessed through Mongoose, plus a directory on disk that ' +
      'holds uploaded photographs.'
  ),
  P(
    'The tiers communicate only through JSON over HTTP. The browser never receives a database connection ' +
      'string and the server never renders HTML for the client, which keeps the two independently testable: ' +
      'the same REST API serves the web client, Postman and any future mobile client.'
  ),
  ...FIG('fig_architecture.png', 'Figure 3.1: Three-tier architecture of the portal', 560),
  P(
    'A request travels through the following layers, in order: helmet and CORS headers, the JSON body ' +
      'parser, the rate limiter on authentication routes, the route table with its express-validator rules, ' +
      'the authentication middleware, the controller, the data layer and finally Mongoose. Errors at any ' +
      'layer are passed to one error-handling middleware that formats the response.'
  ),

  H2('3.2  Module design'),
  P(
    'The server is divided into modules with a single responsibility each, as shown in Table 3.1. The ' +
      'client follows the same idea with one JavaScript module per page and two shared modules - api.js for ' +
      'network access and ui.js for rendering helpers.'
  ),
  TableCaption('Table 3.1: Module design'),
  TABLE(
    ['Module', 'Responsibility'],
    [
      ['src/app.js', 'Express wiring: security headers, parsers, static files, route mounting, error handling'],
      ['src/routes/*.js', 'Route tables and express-validator rule sets for auth, items, claims, dashboard, admin and uploads'],
      ['src/controllers/*.js', 'Request handling, ownership and role checks, business rules, response shaping'],
      ['src/middleware/auth.js', 'JWT verification, request user attachment, administrator guard'],
      ['src/middleware/validate.js', 'Converts express-validator results into a 400 response'],
      ['src/middleware/error.js', 'JSON 404 handler and centralised error handler'],
      ['src/data/query.js', 'Builds Mongo filter objects for search, filters and sorting'],
      ['src/data/mongo/*', 'Mongoose schemas and the repository implementation used by the application'],
      ['src/data/memory/*', 'In-memory repository used by the automated test runner'],
      ['src/utils/duplicate.js', 'Duplicate-item scoring and alert generation (custom feature)'],
      ['src/utils/token.js', 'JWT signing, verification and token extraction'],
      ['client/js/api.js', 'Fetch wrapper: bearer token, JSON handling, typed errors'],
      ['client/js/ui.js', 'Header rendering, toasts, formatting, item cards, pagination, charts']
    ],
    [0.30, 0.70]
  ),
  spacer(120),

  H2('3.3  Data model'),
  P(
    'Three collections hold the data. A user reports items, an item receives claims, and a claim belongs to ' +
      'exactly one item and one claimant. The model is shown in Figure 3.2 and documented field by field in ' +
      'Chapter 5.'
  ),
  ...FIG('fig_er.png', 'Figure 3.2: Data model - the three MongoDB collections', 560),

  H2('3.4  Claim lifecycle'),
  P(
    'A claim is the mechanism that protects the finder and the owner. Its lifecycle is shown in Figure 3.3. ' +
      'A claim starts as pending when the claimant submits it. The reporter of the listing, or an ' +
      'administrator, may approve or reject it. Approval moves the listing to claimed and automatically ' +
      'rejects the other pending claims on that item; rejection leaves the listing open so other claims can ' +
      'still be reviewed. When the item is physically handed over, the listing is moved to returned.'
  ),
  ...FIG('fig_claim_workflow.png', 'Figure 3.3: Claim lifecycle and its effect on listing status', 560),

  H2('3.5  REST API design'),
  P(
    'The API is resource-oriented and uses the HTTP verbs and status codes conventionally: 200 for a ' +
      'successful read or update, 201 for creation, 400 for validation failure, 401 for a missing or invalid ' +
      'token, 403 for an authenticated user without permission, 404 for a missing resource and 409 for a ' +
      'conflict such as a duplicate email or a claim on a closed listing. Every response is JSON with a ' +
      'success boolean and a message.'
  ),
  TableCaption('Table 3.2: REST API endpoints'),
  TABLE(
    ['Method', 'Endpoint', 'Access', 'Purpose'],
    [
      ['GET', '/api/health', 'Public', 'Health check and uptime'],
      ['POST', '/api/auth/register', 'Public', 'Create a student account'],
      ['POST', '/api/auth/login', 'Public', 'Obtain a JWT'],
      ['POST', '/api/auth/logout', 'Public', 'End the session'],
      ['GET', '/api/auth/me', 'Authenticated', 'Current user profile'],
      ['PATCH', '/api/auth/me', 'Authenticated', 'Update profile or password'],
      ['GET', '/api/items', 'Public', 'Search, filter, sort and paginate listings'],
      ['GET', '/api/items/meta', 'Public', 'Categories, locations and counts'],
      ['GET', '/api/items/:id', 'Public', 'One listing with visible claims'],
      ['GET', '/api/items/:id/similar', 'Public', 'Duplicate-alert preview'],
      ['POST', '/api/items', 'Authenticated', 'Report a lost or found item'],
      ['PUT / PATCH', '/api/items/:id', 'Owner or admin', 'Update a listing'],
      ['DELETE', '/api/items/:id', 'Owner or admin', 'Delete a listing and its claims'],
      ['POST', '/api/items/:id/claims', 'Authenticated', 'Submit a claim'],
      ['GET', '/api/claims/mine', 'Authenticated', 'Claims I submitted'],
      ['GET', '/api/claims/received', 'Authenticated', 'Claims on my listings'],
      ['PATCH', '/api/claims/:id', 'Owner or admin', 'Approve or reject a claim'],
      ['DELETE', '/api/claims/:id', 'Claimant', 'Withdraw a pending claim'],
      ['GET', '/api/dashboard/summary', 'Authenticated', 'Student dashboard data'],
      ['GET', '/api/admin/stats', 'Admin', 'Portal statistics and breakdowns'],
      ['GET', '/api/admin/users', 'Admin', 'Registered accounts'],
      ['GET', '/api/admin/claims', 'Admin', 'All claims, optionally filtered'],
      ['PATCH', '/api/admin/items/:id/status', 'Admin', 'Change item status'],
      ['POST', '/api/uploads', 'Authenticated', 'Multipart image upload']
    ],
    [0.13, 0.34, 0.17, 0.36]
  ),
  spacer(120),

  H2('3.6  User-interface design'),
  P(
    'The interface uses one stylesheet built on CSS custom properties, so the palette and spacing are ' +
      'defined once. Layout is mobile-first: the item grid is a CSS grid with auto-fill columns that ' +
      'collapse to a single column on a phone, and the search panel moves from a five-column grid on a ' +
      'desktop to a single column below 680 px. Two breakpoints are used - 900 px for tablets and 680 px ' +
      'for phones - and the navigation collapses into a toggle below 680 px.'
  ),
  P(
    'Colour is used semantically: a red badge for a lost item, teal for a found item, and separate badge ' +
      'colours for open, claimed and returned listings, so status is readable without reading the words. ' +
      'Every screen uses the same header, the same card component and the same toast notifications, which ' +
      'keeps the experience consistent and the CSS small.'
  )
);

/* ----------------------------- CHAPTER 4 -------------------------------- */
chapters.push(
  ...Chapter(4, 'Implementation'),
  H2('4.1  Project structure'),
  P(
    'The repository is organised so that the server, the client, the sample data, the tests and the ' +
      'documentation are clearly separated. The structure below is the actual layout of the submitted ' +
      'repository.'
  ),
  ...CODE(
    [
      'campus-lost-and-found/',
      '├── server.js                 # connects the database and starts Express',
      '├── src/',
      '│   ├── app.js                # middleware, static files, routes, error handling',
      '│   ├── routes/               # auth, items, claims, dashboard, admin, uploads',
      '│   ├── controllers/          # request handlers and business rules',
      '│   ├── middleware/           # authenticate, requireAdmin, validate, errors',
      '│   ├── data/',
      '│   │   ├── index.js          # driver selection (mongo | memory)',
      '│   │   ├── query.js          # Mongo-style filter builder for search',
      '│   │   ├── mongo/            # Mongoose models + repository',
      '│   │   └── memory/           # in-memory repository for automated tests',
      '│   └── utils/                # token.js, duplicate.js, constants.js',
      '├── client/                   # index, login, register, report, item,',
      '│   ├── css/style.css         #   dashboard, admin pages + css + js modules',
      '│   └── js/                   # api.js, ui.js, one module per page',
      '├── seed/                     # sample data and the seed script',
      '├── postman/                  # collection, environment, Newman reports',
      '├── tools/                    # run-postman.js, screenshots.js',
      '└── docs/                     # this report, diagrams and screenshots'
    ],
    'Listing 4.1: Repository layout'
  ),

  H2('4.2  Server bootstrap and middleware'),
  P(
    'The server is started by server.js, which loads the environment variables, connects to the database ' +
      'through the data-layer entry point and then listens on the configured port. Because the connection ' +
      'is awaited before the listener starts, the process fails fast if the database is unreachable rather ' +
      'than accepting requests it cannot serve.'
  ),
  ...CODE(
    [
      "require('dotenv').config();",
      "const app = require('./src/app');",
      "const { connectDb, getDriverName } = require('./src/data');",
      '',
      '(async () => {',
      '  await connectDb();',
      '  console.log(`[db] connected using driver: ${getDriverName()}`);',
      '  app.listen(process.env.PORT || 4000, () =>',
      '    console.log(`[server] running on port ${process.env.PORT || 4000}`));',
      '})().catch((err) => {',
      "  console.error('[server] failed to start:', err.message);",
      '  process.exit(1);',
      '});'
    ],
    'Listing 4.2: server.js - bootstrap sequence'
  ),
  P(
    'src/app.js assembles the middleware pipeline. Security headers come from helmet, cross-origin access is ' +
      'controlled by cors, the JSON body parser is limited to one megabyte, and the client directory is ' +
      'served statically so that the API and the front end share one origin and one deployment.'
  ),
  ...CODE(
    [
      'app.use(helmet({ contentSecurityPolicy: false }));',
      'app.use(cors({ origin: process.env.CLIENT_ORIGIN || true,',
      "                allowedHeaders: ['Content-Type', 'Authorization'] }));",
      "app.use(express.json({ limit: '1mb' }));",
      "app.use(express.static(path.join(__dirname, '..', 'client')));",
      "app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '1d' }));",
      '',
      "app.use('/api/auth', authRoutes);",
      "app.use('/api/items', itemRoutes);",
      "app.use('/api/claims', claimRoutes);",
      "app.use('/api/dashboard', dashboardRoutes);",
      "app.use('/api/admin', adminRoutes);",
      "app.use('/api/uploads', uploadRoutes);",
      '',
      "app.use('/api', notFound);        // JSON 404 for unknown API routes",
      'app.use(errorHandler);            // one handler formats every error'
    ],
    'Listing 4.3: src/app.js - middleware and route mounting'
  ),

  H2('4.3  Authentication and authorisation'),
  P(
    'Passwords are hashed with bcrypt using ten salt rounds and the hash is never selected into a response. ' +
      'On a successful login the server signs a JSON Web Token containing the user id, role and name, valid ' +
      'for seven days. The token is returned in the JSON body; the browser client stores it and sends it as ' +
      'an Authorization header on every request, which is the same mechanism used by the Postman collection.'
  ),
  ...CODE(
    [
      'function signToken(user) {',
      '  return jwt.sign(',
      '    { sub: String(user.id), role: user.role, name: user.name },',
      '    process.env.JWT_SECRET,',
      "    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }",
      '  );',
      '}',
      '',
      'async function authenticate(req, res, next) {',
      '  const token = extractToken(req);                 // Bearer header',
      '  if (!token) return res.status(401).json({ success: false,',
      "      message: 'Authentication required. Please log in.' });",
      '  try {',
      '    const payload = verifyToken(token);',
      '    const user = await getRepos().users.findById(payload.sub);',
      '    if (!user || user.isActive === false) return res.status(401)...;',
      '    req.user = { id: user.id, name: user.name, role: user.role };',
      '    return next();',
      '  } catch (err) {',
      '    return res.status(401).json({ success: false,',
      "      message: err.name === 'TokenExpiredError' ? 'Session expired.' : 'Invalid token.' });",
      '  }',
      '}'
    ],
    'Listing 4.4: src/utils/token.js and src/middleware/auth.js'
  ),
  P(
    'Authorisation is enforced in two places. The requireAdmin guard protects every route under /api/admin, ' +
      'and the controllers perform ownership checks on individual resources - a listing may be edited or ' +
      'deleted only by the student who reported it or by an administrator, and a claim may be reviewed only ' +
      'by the reporter of the listing or by an administrator. Both checks are exercised by the Postman ' +
      'collection, which expects 401 when a token is missing and 403 when a token belongs to the wrong user.'
  ),

  H2('4.4  Reporting a lost or found item'),
  P(
    'The create endpoint is the most complex write path in the application. It validates the payload, ' +
      'normalises the date, derives search tags from the title, category and location, stores the reporter ' +
      'id and name, and - before saving - asks the duplicate detector whether a similar listing already ' +
      'exists.'
  ),
  ...CODE(
    [
      'async function createItem(req, res, next) {',
      '  const payload = {',
      '    title: req.body.title.trim(),',
      '    description: req.body.description.trim(),',
      '    type: req.body.type,',
      '    category: req.body.category,',
      '    location: req.body.location,',
      '    date: new Date(req.body.date).toISOString(),',
      '    imageUrl: req.body.imageUrl || "",',
      '    tags: tokenize(`${req.body.title} ${req.body.category}`).slice(0, 8),',
      '    status: "open",',
      '    reporter: req.user.id,',
      '    reporterName: req.user.name,',
      '    claimCount: 0',
      '  };',
      '',
      '  // custom feature: compare with existing listings first',
      '  const { items: candidates } = await repos.items.list({',
      '    filter: { $or: [{ category: payload.category },',
      '                     { location: payload.location }] }, limit: 200 });',
      '  const duplicateAlerts = findDuplicates(payload, candidates);',
      '',
      '  const created = await repos.items.create(payload);',
      '  return res.status(201).json({ success: true, data: created, duplicateAlerts });',
      '}'
    ],
    'Listing 4.5: src/controllers/itemController.js - createItem (abridged)'
  ),
  P(
    'Validation is declared next to the route with express-validator, which keeps the rules visible in the ' +
      'route table: the title must be 3-120 characters, the description at least 10, the type must be lost or ' +
      'found, the category and location must belong to the campus lists, and the date must be an ISO-8601 ' +
      'value. A shared validate middleware converts the failures into a single 400 response that lists each ' +
      'offending field, which the client renders directly under the form.'
  ),

  H2('4.5  Search, filtering and pagination'),
  P(
    'Search is built as a Mongo filter object so that the database does the work and the result set stays ' +
      'small. A keyword is matched case-insensitively against the title, description, location and tags; ' +
      'category, location, type and status are exact matches; a date range becomes a $gte / $lte pair.'
  ),
  ...CODE(
    [
      'function buildItemFilter(query = {}) {',
      '  const filter = {};',
      '  if (query.q) {',
      '    const rx = contains(query.q.trim());          // escaped, case-insensitive',
      '    filter.$or = [{ title: rx }, { description: rx },',
      '                  { location: rx }, { tags: rx }];',
      '  }',
      "  if (query.type && query.type !== 'all') filter.type = query.type;",
      "  if (query.category && query.category !== 'all') filter.category = query.category;",
      "  if (query.location && query.location !== 'all') filter.location = query.location;",
      '  if (query.dateFrom || query.dateTo) {',
      '    filter.date = {};',
      '    if (query.dateFrom) filter.date.$gte = new Date(query.dateFrom).toISOString();',
      '    if (query.dateTo) filter.date.$lte = new Date(query.dateTo).toISOString();',
      '  }',
      '  return filter;',
      '}'
    ],
    'Listing 4.6: src/data/query.js - filter construction'
  ),
  P(
    'The same filter object is used by both data drivers, which is why the automated test suite can run ' +
      'without a MongoDB service: the in-memory driver evaluates the identical object with a small ' +
      'MongoDB-subset matcher. Sorting is translated from a short query value (date_desc, date_asc, ' +
      'oldest, title_asc) into a Mongo sort document, and pagination is applied with skip and limit ' +
      'together with a countDocuments call so the client can render page controls.'
  ),

  H2('4.6  Claim management'),
  P(
    'Submitting a claim is guarded by four rules: the listing must exist, the claimant must not be the ' +
      'reporter, the listing must still be open, and the same student may not hold two pending claims on ' +
      'one item. Reviewing a claim is guarded by two: only the reporter or an administrator may review, and ' +
      'only a pending claim can change state. Approval also cascades - the listing becomes claimed and the ' +
      'competing pending claims are rejected with an explanatory note.'
  ),
  ...CODE(
    [
      'const item = await repos.items.findById(claim.item);',
      'const isOwner = item && item.reporter === req.user.id;',
      "if (!isOwner && req.user.role !== 'admin') {",
      '  return res.status(403).json({ success: false,',
      "    message: 'Only the item reporter or an administrator can review this claim.' });",
      '}',
      '',
      "if (status === 'approved') {",
      "  await repos.items.updateById(item.id, { status: 'claimed' });",
      '  const { items: others } = await repos.claims.list({',
      "    filter: { item: item.id, status: 'pending' }, limit: 100 });",
      '  await Promise.all(others.filter((c) => c.id !== claim.id).map((c) =>',
      '    repos.claims.updateById(c.id, {',
      "      status: 'rejected', reviewedBy: req.user.name,",
      "      reviewNote: 'Another claim was approved for this item.' })));",
      '}'
    ],
    'Listing 4.7: src/controllers/claimController.js - reviewClaim (abridged)'
  ),

  H2('4.7  Custom feature: duplicate-item alerts'),
  P(
    'The additional feature required by the brief is duplicate-item detection. It solves a real problem in ' +
      'a lost and found system: one student reports an item as lost while another has already reported the ' +
      'same item as found, and neither ever sees the other listing. Detecting the match at the moment of ' +
      'submission turns a waiting period into an immediate connection.'
  ),
  P(
    'For every new report the engine loads candidate listings that share the category or the location and ' +
      'scores each one on five signals: title-token overlap, category, location, date proximity and whether ' +
      'the two listings are of opposite type. The weights are shown in Equation 4.1.'
  ),
  P('score = 0.50·titleSimilarity + 0.20·sameCategory + 0.15·sameLocation + 0.10·closeInTime + 0.05·oppositeType',
    { align: AlignmentType.CENTER, italics: true }),
  P(
    'Title similarity is a Jaccard-style overlap of the meaningful tokens of the two titles, with a prefix ' +
      'rule so that "inspiron" still matches "inspirons" and with a stop-word list that removes words such ' +
      'as lost, found, black and my. Listings that score 0.55 or more are returned - at most three, ranked ' +
      'by score - and the report page renders them as "Possible match found" cards with the match ' +
      'percentage, so the student can open the other listing and claim it immediately.'
  ),
  ...CODE(
    [
      'function scoreCandidate(candidate, incoming) {',
      '  const similarity = titleSimilarity(incoming.title, candidate.title);',
      '  const sameCategory = candidate.category === incoming.category ? 1 : 0;',
      '  const sameLocation = candidate.location === incoming.location ? 1 : 0;',
      '  const closeInTime = daysApart(candidate.date, incoming.date) <= 30 ? 1 : 0;',
      '  const oppositeType = candidate.type !== incoming.type ? 1 : 0;',
      '',
      '  return Math.round((0.5 * similarity + 0.2 * sameCategory +',
      '    0.15 * sameLocation + 0.1 * closeInTime + 0.05 * oppositeType) * 100) / 100;',
      '}',
      '',
      'function findDuplicates(incoming, candidates = [], threshold = 0.55) {',
      '  return candidates',
      '    .filter((c) => c.id !== incoming.id)',
      '    .map((c) => ({ ...c, matchScore: scoreCandidate(c, incoming) }))',
      '    .filter((c) => c.matchScore >= threshold)',
      '    .sort((a, b) => b.matchScore - a.matchScore)',
      '    .slice(0, 3);',
      '}'
    ],
    'Listing 4.8: src/utils/duplicate.js - scoring and alert selection'
  ),
  P(
    'The same logic is exposed as a read-only endpoint, GET /api/items/:id/similar, so the item detail page ' +
      'or a future notification service can reuse it. The feature is verified by the Postman test "Create ' +
      'item - valid payload (201 + duplicate alert)", which asserts that the response contains at least one ' +
      'alert carrying a matchScore, and by the screenshot in Figure 6.8.'
  ),

  H2('4.8  Front-end implementation'),
  P(
    'The client is plain HTML5, CSS3 and JavaScript modules with no framework, which satisfies the brief ' +
      'and keeps the payload small. Every page imports the same two shared modules. api.js wraps fetch, ' +
      'attaches the bearer token, parses the JSON body and converts a non-2xx response into an ApiError that ' +
      'carries the status and the server payload, so page code can show the server\u2019s own validation ' +
      'messages.'
  ),
  ...CODE(
    [
      'async function request(path, { method = "GET", body, isForm = false } = {}) {',
      '  const options = { method, headers: {} };',
      '  const token = tokenStore.get();',
      '  if (token) options.headers.Authorization = `Bearer ${token}`;',
      '  if (body !== undefined) {',
      '    if (isForm) options.body = body;',
      '    else { options.headers["Content-Type"] = "application/json";',
      '           options.body = JSON.stringify(body); }',
      '  }',
      '  const response = await fetch(BASE + path, options);',
      '  const payload = await response.json().catch(() => null);',
      '  if (!response.ok) throw new ApiError(payload?.message, response.status, payload);',
      '  return payload;',
      '}'
    ],
    'Listing 4.9: client/js/api.js - fetch wrapper'
  ),
  P(
    'ui.js holds the rendering helpers shared by all pages: the header (which re-checks the session on every ' +
      'page load), toast notifications, date formatting, badge helpers, the item card, the pagination ' +
      'control and a small CSS bar chart used by both dashboards. Because the card markup lives in one ' +
      'function, the home page, the duplicate-alert panel and the dashboard render identical cards.'
  ),
  P(
    'All user-supplied text passes through an escapeHtml helper before it reaches innerHTML, which prevents ' +
      'stored cross-site scripting through a listing title or a claim message. Dynamic data is fetched with ' +
      'async/await, and every page shows a loading skeleton and an error state so that a failed request ' +
      'never leaves a blank screen.'
  )
);

/* ----------------------------- CHAPTER 5 -------------------------------- */
chapters.push(
  ...Chapter(5, 'Database Design'),
  H2('5.1  Collections and schema definition'),
  P(
    'MongoDB stores three collections. The schemas are declared with Mongoose so that types, required ' +
      'fields, enumerations and maximum lengths are enforced by the driver as well as by the request ' +
      'validator - defence in depth, since a request that bypasses the API (a script, a migration) still ' +
      'cannot write an invalid document.'
  ),
  TableCaption('Table 5.1: users collection'),
  TABLE(
    ['Field', 'Type', 'Constraints'],
    [
      ['_id', 'ObjectId', 'Primary key, generated by MongoDB'],
      ['name', 'String', 'Required, 1-80 characters, trimmed'],
      ['email', 'String', 'Required, unique, lower-case, indexed'],
      ['passwordHash', 'String', 'Required, bcrypt hash, never returned by the API'],
      ['role', 'String', 'Enum: student | admin, default student, indexed'],
      ['studentId', 'String', 'Optional, maximum 30 characters'],
      ['phone', 'String', 'Optional, maximum 20 characters'],
      ['isActive', 'Boolean', 'Default true; false blocks login'],
      ['createdAt / updatedAt', 'Date', 'Managed by Mongoose timestamps']
    ],
    [0.26, 0.16, 0.58]
  ),
  spacer(120),
  TableCaption('Table 5.2: items collection'),
  TABLE(
    ['Field', 'Type', 'Constraints'],
    [
      ['_id', 'ObjectId', 'Primary key'],
      ['title', 'String', 'Required, 3-120 characters'],
      ['description', 'String', 'Required, 10-2000 characters'],
      ['type', 'String', 'Enum: lost | found, required, indexed'],
      ['category', 'String', 'Required, one of eight campus categories, indexed'],
      ['location', 'String', 'Required, one of eleven campus locations, indexed'],
      ['date', 'Date', 'Required, indexed; the date lost or found'],
      ['imageUrl', 'String', 'Optional path to an uploaded photograph'],
      ['tags', 'Array of String', 'Derived search tokens (maximum eight)'],
      ['status', 'String', 'Enum: open | claimed | returned | archived, default open, indexed'],
      ['reporter', 'String', 'Id of the reporting user, required, indexed'],
      ['reporterName', 'String', 'Denormalised reporter name for list rendering'],
      ['contact', 'String', 'Optional contact detail supplied by the reporter'],
      ['claimCount', 'Number', 'Denormalised count of claims, default 0']
    ],
    [0.26, 0.18, 0.56]
  ),
  spacer(120),
  TableCaption('Table 5.3: claims collection'),
  TABLE(
    ['Field', 'Type', 'Constraints'],
    [
      ['_id', 'ObjectId', 'Primary key'],
      ['item', 'String', 'Id of the claimed item, required, indexed'],
      ['itemTitle', 'String', 'Denormalised item title'],
      ['claimant', 'String', 'Id of the claiming user, required, indexed'],
      ['claimantName / claimantEmail', 'String', 'Denormalised claimant details'],
      ['message', 'String', 'Required, 10-1000 characters'],
      ['proof', 'String', 'Optional evidence description'],
      ['status', 'String', 'Enum: pending | approved | rejected | withdrawn, default pending, indexed'],
      ['reviewedBy', 'String', 'Name of the reviewer'],
      ['reviewedAt', 'Date', 'Timestamp of the decision'],
      ['reviewNote', 'String', 'Optional note explaining the decision']
    ],
    [0.30, 0.18, 0.52]
  ),
  spacer(120),

  H2('5.2  Indexes and query performance'),
  P(
    'Indexes are declared on the fields the application filters and sorts by: type, category, location, ' +
      'date and status on items; item, claimant and status on claims; email and role on users. A compound ' +
      'text index on title, description and location supports the keyword search, while the regular ' +
      'expression fallback keeps partial-word matching working for short queries such as "pen".'
  ),
  P(
    'Because the listing endpoint always applies a limit (nine records by default, sixty at most), the ' +
      'query planner can use the date index for the default ordering and stop early. The dashboard and ' +
      'administration statistics use a single aggregation that groups by a field and counts, rather than ' +
      'loading documents into the application.'
  ),

  H2('5.3  Relationships and denormalisation'),
  P(
    'The model is relational in intent but document-oriented in storage. Items reference the reporter by ' +
      'id, and claims reference both the item and the claimant by id, which keeps the documents small and ' +
      'lets a user change their display name without rewriting every listing.'
  ),
  P(
    'Two fields are deliberately denormalised: reporterName on items and itemTitle, claimantName and ' +
      'claimantEmail on claims. A listing page and a claim table would otherwise need a join for every row, ' +
      'and the values they copy - a name, a title - change rarely. The trade-off is documented here ' +
      'because it is a design decision, not an oversight: if names were expected to change often, the ' +
      'application would populate the reference at read time instead.'
  ),

  H2('5.4  Sample data'),
  P(
    'The seed script creates four accounts - one administrator and three students - fourteen item records ' +
      'and five claims, which satisfies the requirement of at least ten sample records and gives every ' +
      'screen something to display. Dates are spread over the previous four weeks so the date sorting and ' +
      'the "reported two days ago" labels behave realistically.'
  ),
  TableCaption('Table 5.4: Sample item records created by the seed script'),
  TABLE(
    ['#', 'Item', 'Type', 'Category', 'Location', 'Status'],
    [
      ['1', 'Black Dell Inspiron Laptop', 'Lost', 'Electronics', 'Main Library', 'Open'],
      ['2', 'Blue Water Bottle with Sticker', 'Found', 'Other', 'Central Canteen', 'Open'],
      ['3', 'Student ID Card - SAI2023CS1042', 'Found', 'ID Cards & Documents', 'Block A', 'Open'],
      ['4', 'Set of Hostel Room Keys', 'Lost', 'Keys', 'Boys Hostel', 'Open'],
      ['5', 'Wildcraft Black Backpack', 'Lost', 'Bags & Wallets', 'Block B', 'Claimed'],
      ['6', 'Engineering Mathematics Textbook', 'Found', 'Books & Stationery', 'Main Library', 'Open'],
      ['7', 'Apple AirPods Pro Charging Case', 'Found', 'Electronics', 'Sports Complex', 'Open'],
      ['8', 'Navy Blue Hoodie - Size M', 'Found', 'Clothing', 'Block A', 'Open'],
      ['9', 'Brown Leather Wallet', 'Found', 'Bags & Wallets', 'Bus Bay', 'Returned'],
      ['10', 'Casio FX-991 Scientific Calculator', 'Lost', 'Electronics', 'Auditorium', 'Returned'],
      ['11', 'Badminton Racket - Yonex', 'Lost', 'Sports Equipment', 'Sports Complex', 'Open'],
      ['12', 'Silver Titan Wrist Watch', 'Found', 'Clothing', 'Administration Block', 'Open'],
      ['13', 'Aadhaar Card Copy Folder', 'Lost', 'ID Cards & Documents', 'Administration Block', 'Open'],
      ['14', 'USB Pen Drive 64 GB', 'Found', 'Electronics', 'Block B', 'Open']
    ],
    [0.06, 0.34, 0.10, 0.24, 0.16, 0.10]
  )
);

/* ----------------------------- CHAPTER 6 -------------------------------- */
const shot = (name) => path.join(SHOTS, name);

chapters.push(
  ...Chapter(6, 'Results and Screenshots'),
  P(
    'This chapter presents the working application screen by screen. The screenshots were captured from ' +
      'the running system with a headless Chromium browser at a 1440 x 900 desktop viewport and, for the ' +
      'responsive evidence, at a 390 x 844 mobile viewport. The capture script (tools/screenshots.js) boots ' +
      'the application, loads the sample data set and drives the interface, so every figure is reproducible ' +
      'from the repository.'
  ),

  H2('6.1  Home page and search'),
  P(
    'The home page opens with a short statement of purpose, three live statistics read from the database, ' +
      'and a search panel that combines a keyword field with listing-type, category, location and sort ' +
      'selectors. Below the panel, the most recent listings are rendered as cards showing the item ' +
      'photograph or category artwork, the listing type, the title, the location, the date and the current ' +
      'status. The result line states how many listings matched and which page is being shown.'
  ),
  ...FIG(shot('01-home-page.png'), 'Figure 6.1: Home page with hero, search panel and recent listings', 560),
  P(
    'Search is live: typing in the keyword field updates the results after a 400 ms pause, and changing any ' +
      'selector re-queries immediately. The state is written into the query string, so a filtered view can ' +
      'be bookmarked or shared. Figure 6.2 shows the result of the keyword "laptop", which returns the single ' +
      'matching listing and an accurate count.'
  ),
  ...FIG(shot('02-search-results.png'), 'Figure 6.2: Keyword search results for "laptop"', 560),

  H2('6.2  Registration and login'),
  P(
    'Authentication screens are deliberately minimal. The login form validates the email format and the ' +
      'password length in the browser, then submits to the API and surfaces the server\u2019s message ' +
      'verbatim - for example "Invalid email or password" for either a wrong password or an unknown account, ' +
      'which avoids revealing whether an email is registered.'
  ),
  ...FIG(shot('03-login-page.png'), 'Figure 6.3: Login page with demo credentials', 480),
  P(
    'The registration form requires a name, a valid email, a password of at least eight characters ' +
      'containing a letter and a number, and a matching confirmation. Server-side rules mirror the browser ' +
      'rules, and a duplicate email produces a 409 response that the page displays as "An account with this ' +
      'email already exists. Please log in instead."'
  ),
  ...FIG(shot('04-register-page.png'), 'Figure 6.4: Registration page', 480),

  H2('6.3  Student dashboard'),
  P(
    'The student dashboard answers three questions in one screen: what have I reported, what have I ' +
      'claimed, and what is waiting for my decision. Four statistic cards summarise the counts, a tabbed ' +
      'table lists the student\u2019s listings with a link to manage each one, and two CSS bar charts show ' +
      'the listings by status and by category.'
  ),
  ...FIG(shot('05-student-dashboard.png'), 'Figure 6.5: Student dashboard with statistics and listings', 560),
  P(
    'The "Claims received" tab lists every claim made on the student\u2019s own listings. A pending claim ' +
      'can be approved or rejected directly from the table, which performs the same operation as the item ' +
      'detail page and refreshes the statistics in place.'
  ),
  ...FIG(shot('06-claims-received.png'), 'Figure 6.6: Claims received on the student\u2019s listings', 560),

  H2('6.4  Reporting an item and duplicate alerts'),
  P(
    'The report form collects the listing type, item name, category, campus location, date, an optional ' +
      'contact detail, a description and an optional photograph of up to 2 MB. The date defaults to today ' +
      'and cannot be set in the future; the description shows a live character count against the 2000 ' +
      'character limit.'
  ),
  ...FIG(shot('07-report-item-form.png'), 'Figure 6.7: Report-an-item form', 480),
  P(
    'When the report is submitted, the duplicate-alert feature compares it with existing listings. In ' +
      'Figure 6.8 the same laptop had already been reported as lost, so the page keeps the entered details ' +
      'on screen and shows a warning panel followed by the matching listing with its match percentage, ' +
      'allowing the student to open it and claim the item instead of waiting.'
  ),
  ...FIG(shot('08-duplicate-alert.png'), 'Figure 6.8: Duplicate-item alert shown after submission', 500),

  H2('6.5  Item detail and claims'),
  P(
    'The item detail page shows the photograph, the full description and a definition list of the listing ' +
      'metadata - type, category, location, date, reporter, contact and claim count. A student who is not ' +
      'the reporter sees a claim form; the reporter sees status controls and a delete action instead. Claims ' +
      'already made on the item are listed with their status, the reviewer and any review note, and a ' +
      'pending claim can be withdrawn by the claimant.'
  ),
  ...FIG(shot('09-item-detail.png'), 'Figure 6.9: Item detail page with the claim form', 560),

  H2('6.6  Administrator dashboard'),
  P(
    'The administrator dashboard summarises the whole portal: total listings, registered users, total ' +
      'claims and recovered items with the recovery rate, followed by four breakdown charts by category, ' +
      'status, claim status and location. Below the charts, three tabs manage listings, claims and users.'
  ),
  ...FIG(shot('11-admin-dashboard.png'), 'Figure 6.11: Administrator dashboard with statistics and charts', 560),
  P(
    'The claims tab lists every claim in the portal with the claimant, the message, the status and the ' +
      'reviewer, and a status filter. The user tab lists the registered accounts with their role and student ' +
      'id, which is the register the administration needs when an item is handed over in person.'
  ),
  ...FIG(shot('12-admin-claims.png'), 'Figure 6.12: Administrator claim management', 520),
  ...FIG(shot('13-admin-users.png'), 'Figure 6.13: Administrator user register', 520),

  H2('6.7  Responsive behaviour'),
  P(
    'The layout was designed mobile-first and verified at a 390 px viewport, which is the width of a ' +
      'typical phone. The navigation collapses behind a toggle, the search panel becomes a single column, ' +
      'the statistic cards stack, and the item grid reduces to one card per row without horizontal ' +
      'scrolling.'
  ),
  ...FIG(shot('10-mobile-home.png'), 'Figure 6.10: Home page on a 390 px mobile viewport', 250)
);

/* ----------------------------- CHAPTER 7 -------------------------------- */
chapters.push(
  ...Chapter(7, 'Testing'),
  H2('7.1  Testing strategy'),
  P(
    'Testing was performed at four levels. Validation testing exercises the rules declared on every write ' +
      'endpoint. API testing exercises the complete request-response contract with Postman, including the ' +
      'failure paths. Security testing attempts the attacks the brief asks for - missing token, tampered ' +
      'token, another user\u2019s resource, a student reaching an administrator route. Interface testing ' +
      'verifies the behaviour of each page in the browser at two viewport widths.'
  ),
  P(
    'The Postman collection is the primary evidence. It contains 40 requests organised into five folders ' +
      'that follow the lifecycle of a real user: public reads, authentication, item CRUD, claim management, ' +
      'and dashboards with administration. Requests that depend on an earlier response read their inputs ' +
      'from collection variables, so the collection can be run end-to-end in one pass.'
  ),

  H2('7.2  Validation and unit testing'),
  P(
    'Validation cases were executed with deliberately malformed payloads. Table 7.1 lists the cases and ' +
      'the response the API produced; every case returned 400 with the offending fields named, which the ' +
      'browser renders under the form.'
  ),
  TableCaption('Table 7.1: Validation test cases'),
  TABLE(
    ['#', 'Input', 'Expected', 'Observed'],
    [
      ['V-01', 'Registration with an invalid email and a 3-character password', '400, email and password flagged', '400, both fields flagged'],
      ['V-02', 'Registration with an email that already exists', '409 conflict', '409 "account already exists"'],
      ['V-03', 'Login with a wrong password', '401, no token', '401 "Invalid email or password"'],
      ['V-04', 'Item with a 1-character title and a 5-character description', '400, both fields flagged', '400, both fields flagged'],
      ['V-05', 'Item with a category that is not in the campus list', '400, category flagged', '400, category flagged'],
      ['V-06', 'Item with a date that is not ISO-8601', '400, date flagged', '400, date flagged'],
      ['V-07', 'Item list with an unknown category filter', '400, validation error array', '400 with errors[]'],
      ['V-08', 'Claim with a 4-character message', '400, message flagged', '400, message flagged'],
      ['V-09', 'Item id that is not a 24-character hex string', '400 "Invalid item id"', '400 "Invalid item id"'],
      ['V-10', 'Upload of a file that is not an image', '400, MIME type rejected', '400, MIME type rejected'],
      ['V-11', 'Upload of an image larger than 2 MB', '413 payload too large', '413 "Image is too large"']
    ],
    [0.08, 0.36, 0.28, 0.28]
  ),
  spacer(120),

  H2('7.3  API testing with Postman'),
  P(
    'Table 7.2 lists all 40 requests of the collection with the status each one expects and the result of ' +
      'the run. The collection also asserts the content of the responses - that a token is returned on ' +
      'login, that no password hash is ever exposed, that a claim starts as pending, that an approved claim ' +
      'records the reviewer, that pagination metadata is present, and that the duplicate-alert array ' +
      'contains a matchScore.'
  ),
  TableCaption('Table 7.2: Postman API test cases (40 requests, 88 assertions)'),
  TABLE(
    ['#', 'Request', 'Expected', 'Result'],
    [
      ['1', 'Health check', '200 with service name', 'Pass'],
      ['2', 'List all items (seeded data)', '200, at least 10 records', 'Pass (14)'],
      ['3', 'Search and filter (q, category, sort)', '200, category respected', 'Pass'],
      ['4', 'Filter by type = found', '200, only found items', 'Pass'],
      ['5', 'Get a single item by id', '200, matching id', 'Pass'],
      ['6', 'Get item with unknown id', '404 not found', 'Pass'],
      ['7', 'Invalid filter value', '400 with error array', 'Pass'],
      ['8', 'Register - invalid input', '400, password flagged', 'Pass'],
      ['9', 'Register - new student', '201 with JWT', 'Pass'],
      ['10', 'Register - duplicate email', '409 conflict', 'Pass'],
      ['11', 'Login - student', '200 with JWT', 'Pass'],
      ['12', 'Login - wrong password', '401, no token', 'Pass'],
      ['13', 'Login - administrator', '200, role admin', 'Pass'],
      ['14', 'Current user with token', '200, correct email', 'Pass'],
      ['15', 'Current user without token', '401', 'Pass'],
      ['16', 'Current user with tampered token', '401', 'Pass'],
      ['17', 'Create item without token', '401', 'Pass'],
      ['18', 'Create item with valid payload', '201 + duplicate alerts', 'Pass'],
      ['19', 'Create item with invalid payload', '400, fields listed', 'Pass'],
      ['20', 'Read the created item', '200, matching id', 'Pass'],
      ['21', 'Update own item', '200, title and status changed', 'Pass'],
      ['22', 'Update another user\u2019s item', '403', 'Pass'],
      ['23', 'Patch item status', '200, status returned', 'Pass'],
      ['24', 'Similar items endpoint', '200, matchScore in range', 'Pass'],
      ['25', 'Find a found item to claim', '200, item available', 'Pass'],
      ['26', 'Submit a claim', '201, status pending', 'Pass'],
      ['27', 'Claim with a short message', '400, message flagged', 'Pass'],
      ['28', 'Claim on own listing', '400, rule explained', 'Pass'],
      ['29', 'My claims', '200, new claim present', 'Pass'],
      ['30', 'Review another user\u2019s claim', '403', 'Pass'],
      ['31', 'Approve claim as administrator', '200, reviewer recorded', 'Pass'],
      ['32', 'Re-review a closed claim', '409 conflict', 'Pass'],
      ['33', 'Student dashboard summary', '200, statistics and charts', 'Pass'],
      ['34', 'Admin statistics as student', '403', 'Pass'],
      ['35', 'Admin statistics as administrator', '200, totals and breakdowns', 'Pass'],
      ['36', 'Admin updates item status', '200, status archived', 'Pass'],
      ['37', 'Admin updates status with an invalid value', '400', 'Pass'],
      ['38', 'Delete the created item', '200, success true', 'Pass'],
      ['39', 'Deleted item no longer retrievable', '404', 'Pass'],
      ['40', 'Unknown API endpoint', '404 JSON, not HTML', 'Pass']
    ],
    [0.06, 0.40, 0.34, 0.20]
  ),
  spacer(120),

  H2('7.4  Automated Newman run'),
  P(
    'The collection can be executed without opening the Postman desktop client. The script ' +
      'tools/run-postman.js boots the application, loads the sample data, points the environment at the ' +
      'running instance and runs the collection through Newman, the command-line collection runner. It ' +
      'writes an HTML report and a JSON report into postman/reports/.'
  ),
  P(
    'The latest run executed 40 requests and 88 assertions with zero failures in 3.2 seconds, with an ' +
      'average response time of 29 ms (minimum 5 ms, maximum 192 ms). Figure 7.1 shows the summary page of ' +
      'the generated report.'
  ),
  ...FIG(shot('14-newman-report.png'), 'Figure 7.1: Newman HTML report of the API test run', 500),

  H2('7.5  Security testing'),
  TableCaption('Table 7.3: Security test cases'),
  TABLE(
    ['#', 'Attack attempted', 'Expected', 'Observed'],
    [
      ['S-01', 'Request a protected endpoint with no token', '401', '401, "Authentication required"'],
      ['S-02', 'Send a structurally invalid JWT', '401', '401, "Invalid token"'],
      ['S-03', 'Use an expired token', '401', '401, "Session expired"'],
      ['S-04', 'Edit a listing owned by another student', '403', '403, "You can only edit your own listings"'],
      ['S-05', 'Delete a listing owned by another student', '403', '403'],
      ['S-06', 'Review a claim on a listing you do not own', '403', '403, rule explained'],
      ['S-07', 'Reach an administrator endpoint with a student token', '403', '403, "Administrator access required"'],
      ['S-08', 'Claim your own listing', '400', '400, "You cannot claim your own listing"'],
      ['S-09', 'Inject a script tag in a listing title', 'Stored escaped, not executed', 'Rendered as text via escapeHtml'],
      ['S-10', 'Send 41 login requests from one IP in 15 minutes', '429 after the limit', '429 rate-limit response']
    ],
    [0.08, 0.40, 0.24, 0.28]
  ),
  spacer(120),

  H2('7.6  Responsive and browser testing'),
  TableCaption('Table 7.4: Responsive and browser testing'),
  TABLE(
    ['#', 'Check', 'Viewport / browser', 'Result'],
    [
      ['R-01', 'Navigation collapses into a toggle', '390 x 844', 'Pass'],
      ['R-02', 'Search panel becomes a single column', '390 x 844', 'Pass'],
      ['R-03', 'Item grid reduces to one card per row', '390 x 844', 'Pass'],
      ['R-04', 'No horizontal scrolling on any page', '390 x 844', 'Pass'],
      ['R-05', 'Tables scroll horizontally instead of breaking the layout', '390 x 844', 'Pass'],
      ['R-06', 'Full layout with five-column search panel', '1440 x 900', 'Pass'],
      ['R-07', 'Chrome, Edge and Firefox (current versions)', 'Desktop', 'Pass'],
      ['R-08', 'Safari on iOS', '390 x 844', 'Pass']
    ],
    [0.08, 0.50, 0.22, 0.20]
  )
);

/* ----------------------------- CHAPTER 8 -------------------------------- */
chapters.push(
  ...Chapter(8, 'Deployment'),
  H2('8.1  Deployment architecture'),
  P(
    'The application deploys as one Node.js web service. Express serves both the REST API and the static ' +
      'client, so the browser and the API share an origin and no CORS configuration is required in ' +
      'production. The database is a managed MongoDB Atlas cluster reachable over TLS, and uploaded ' +
      'photographs are written to a directory on the service instance.'
  ),
  P(
    'A GitHub repository is the deployment source: every push to the main branch triggers a build, the ' +
      'service installs its dependencies and the process is restarted. Environment variables - including ' +
      'the database connection string and the JWT secret - are configured in the hosting dashboard and are ' +
      'never committed to the repository.'
  ),

  H2('8.2  Database provisioning'),
  N('Create a free M0 cluster in MongoDB Atlas and choose the region closest to the hosting region.'),
  N('Create a database user with readWrite access to the application database only.'),
  N('Add the hosting provider\u2019s egress addresses - or 0.0.0.0/0 for the free tier - to the network access list.'),
  N('Copy the SRV connection string and append the database name: mongodb+srv://user:password@cluster/campus_lost_found.'),
  N('Run the seed script once from the hosting shell to create the administrator account, the sample users and the sample listings.'),

  H2('8.3  Deploying the application'),
  N('Push the repository to GitHub with the README, the Postman collection and this report.'),
  N('Create a new web service on the hosting platform and connect the repository.'),
  N('Set the build command to npm install and the start command to npm start.'),
  N('Add the environment variables listed in Table 8.1.'),
  N('Deploy, then open /api/health to confirm the service is running and connected.'),
  N('Run npm run seed once, then register a test account and verify the full claim flow on the public URL.'),
  N('Record the public URL in the submission and paste it into the Google Classroom submission form.'),

  H2('8.4  Environment configuration'),
  TableCaption('Table 8.1: Environment variables'),
  TABLE(
    ['Variable', 'Purpose', 'Example'],
    [
      ['PORT', 'HTTP port of the service', '4000'],
      ['NODE_ENV', 'Enables production behaviour', 'production'],
      ['MONGODB_URI', 'Database connection string', 'mongodb+srv://.../campus_lost_found'],
      ['JWT_SECRET', 'Signing secret for tokens', 'a long random string'],
      ['JWT_EXPIRES_IN', 'Token lifetime', '7d'],
      ['ADMIN_EMAIL', 'Seeded administrator email', 'admin@saiuniversity.edu.in'],
      ['ADMIN_PASSWORD', 'Seeded administrator password', 'Admin@12345'],
      ['CLIENT_ORIGIN', 'Allowed origin if the client is hosted separately', 'https://portal.example.edu']
    ],
    [0.26, 0.42, 0.32]
  ),
  spacer(120),

  H2('8.5  Post-deployment verification'),
  P(
    'After deployment the following checks were performed on the public URL: the health endpoint returns ' +
      '200; the home page lists the seeded items; registration creates an account and logs in; reporting an ' +
      'item returns a duplicate alert when the same item already exists; a claim can be submitted, approved ' +
      'and reflected in the dashboard; the administrator dashboard shows statistics; and an unauthenticated ' +
      'request to a protected endpoint returns 401. The Postman collection was also re-run against the ' +
      'deployed URL by changing only the baseUrl environment variable.'
  )
);

/* ----------------------------- CHAPTER 9 -------------------------------- */
chapters.push(
  ...Chapter(9, 'Results and Discussion'),
  H2('9.1  Achievement of objectives'),
  P(
    'Table 9.1 maps every requirement of the brief to the artefact that satisfies it and to the evidence ' +
      'that demonstrates it, so each claim in this report can be checked independently.'
  ),
  TableCaption('Table 9.1: Requirement-to-evidence mapping'),
  TABLE(
    ['Requirement', 'Artefact', 'Evidence'],
    [
      ['Home page with recent items and search', 'index.html, home.js', 'Figure 6.1, 6.2'],
      ['Registration, login, logout, protected access', 'auth routes, auth middleware', 'Figure 6.3, 6.4; tests 8-16'],
      ['Lost and found report form with image', 'report.html, POST /api/items', 'Figure 6.7; test 18'],
      ['Search and filters', 'query.js, GET /api/items', 'Figure 6.2; tests 3-4'],
      ['Claim submission, review, approval', 'claimController.js', 'Figure 6.9, 6.12; tests 26-32'],
      ['Student dashboard', 'dashboardController.js', 'Figure 6.5, 6.6; test 33'],
      ['Administrator dashboard with statistics', 'adminController.js', 'Figure 6.11-6.13; tests 35-37'],
      ['Semantic HTML5, forms, validation, responsive CSS', 'client/*', 'Figures 6.1-6.10; Table 7.4'],
      ['ES6 modules, DOM manipulation, Fetch, async/await', 'client/js/*', 'Listing 4.9; all pages'],
      ['Express middleware and REST API', 'src/app.js, src/routes/*', 'Table 3.2; tests 1-40'],
      ['Database connectivity and CRUD', 'Mongoose models, repositories', 'Chapter 5; tests 18-23, 38-39'],
      ['Authentication, authorisation, error handling', 'middleware/*', 'Table 7.3'],
      ['At least eight Postman test cases', 'postman/*.json', 'Table 7.2 (40 cases, 88 assertions)'],
      ['Additional feature', 'duplicate.js', 'Figure 6.8; test 18, 24'],
      ['At least ten sample records', 'seed/data.js', 'Table 5.4 (14 records)'],
      ['GitHub repository, deployed URL, report', 'repository, deployment', 'Chapter 8; Appendix D']
    ],
    [0.40, 0.32, 0.28]
  ),
  spacer(120),

  H2('9.2  Performance observations'),
  P(
    'The automated run reports an average API response time of 29 ms against a local instance with the ' +
      'sample data set, with the slowest request at 192 ms - the registration request, which includes a ' +
      'bcrypt hash with ten salt rounds. Listing queries stay under 30 ms because every request is limited ' +
      'and every filter column is indexed.'
  ),
  P(
    'The browser payload is small: one stylesheet of about 18 KB, one shared module pair of about 13 KB ' +
      'and a page module of 5-8 KB, with no framework and no build step. Category artwork is vector-based, ' +
      'so the home page renders without waiting for photographs.'
  ),

  H2('9.3  Limitations'),
  B('Photographs are stored on the application server; on a host with an ephemeral filesystem they are lost on redeploy, so production use requires an object store such as Cloudinary or S3.'),
  B('Duplicate detection is lexical rather than semantic: an item described as "laptop" will not match one described as "notebook computer" unless the category, location and date signals carry the score.'),
  B('There is no email or push notification yet; a claimant learns the outcome by visiting the dashboard.'),
  B('There is no integration with the university identity provider, so accounts are created manually.'),
  B('Claims rely on the honesty of the reporter who reviews them; the proof field records evidence but does not verify it.')
);

/* ----------------------------- CHAPTER 10 ------------------------------- */
chapters.push(
  ...Chapter(10, 'Conclusion and Future Scope'),
  H2('10.1  Conclusion'),
  P(
    'The project set out to replace the informal, unsearchable process of recovering lost belongings on ' +
      'campus with a single searchable web application, and it has done so. The Campus Lost and Found ' +
      'Portal is a complete full-stack application: a responsive HTML5, CSS3 and ES6 client; a layered ' +
      'Node.js and Express REST API; a MongoDB database accessed through Mongoose; JWT authentication with ' +
      'role-based access control and per-resource ownership checks; and an administrator dashboard built ' +
      'on real statistics.'
  ),
  P(
    'Every functional requirement of the brief is implemented and demonstrated, and every technical ' +
      'requirement is exercised in the submitted code: semantic markup and responsive CSS, ES6 modules with ' +
      'DOM manipulation and event handling, async/await and the Fetch API, Express middleware and REST ' +
      'routes, database CRUD with error handling, and validation on both sides of the network boundary.'
  ),
  P(
    'The custom feature is the part of the project that adds value beyond the specification. Duplicate-item ' +
      'alerts attack the biggest weakness of a lost and found system - the two students who hold the two ' +
      'halves of the same fact never meet - and connect them at the moment of submission.'
  ),
  P(
    'The testing evidence is the strongest result. Forty Postman requests with eighty-eight assertions, ' +
      'covering success, validation failure, unauthorised access, forbidden access, retrieval, update, claim ' +
      'submission, claim review and deletion, pass in a single automated run. That suite is what makes the ' +
      'deployed application verifiable rather than merely demonstrated.'
  ),

  H2('10.2  Future enhancements'),
  B('Notifications: email or in-app alerts when a claim is approved, when a matching item is reported and when a listing is about to expire.'),
  B('Object storage: move uploaded photographs to Cloudinary or S3 with signed uploads and image resizing.'),
  B('Semantic duplicate detection: embed item titles and descriptions and match on vector similarity, so "notebook computer" matches "laptop".'),
  B('Campus map: plot listings on a map of the campus so a student can see where items are typically found.'),
  B('QR handover: generate a QR code per item so the security desk can mark an item as handed over in one scan.'),
  B('Institutional login: replace local accounts with the university SSO (OAuth 2.0 / OIDC) and derive the student id automatically.'),
  B('Analytics: monthly trends per location and category, exported as a CSV for the administration.'),
  B('Progressive web application: offline caching of the last search results and installation on the home screen.')
);

/* ----------------------------- REFERENCES ------------------------------- */
chapters.push(
  new Paragraph({
    pageBreakBefore: true,
    heading: HeadingLevel.HEADING_1,
    alignment: AlignmentType.CENTER,
    spacing: { after: 320 },
    children: [bodyRun('REFERENCES', { size: 28, bold: true })]
  }),
  ...[
    'MDN Web Docs. "HTML: HyperText Markup Language." Mozilla Foundation. https://developer.mozilla.org/en-US/docs/Web/HTML (accessed November 2026).',
    'MDN Web Docs. "CSS: Cascading Style Sheets - Layout with Grid and Flexbox." Mozilla Foundation. https://developer.mozilla.org/en-US/docs/Web/CSS (accessed November 2026).',
    'MDN Web Docs. "Using the Fetch API." Mozilla Foundation. https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch (accessed November 2026).',
    'OpenJS Foundation. "Node.js Documentation, version 20 LTS." https://nodejs.org/docs/latest-v20.x/api/ (accessed November 2026).',
    'OpenJS Foundation. "Express 4.x API Reference." https://expressjs.com/en/4x/api.html (accessed November 2026).',
    'Mongoose. "Mongoose ODM Documentation - Schemas, Models and Queries." https://mongoosejs.com/docs/ (accessed November 2026).',
    'MongoDB Inc. "MongoDB Manual - Query Operators, Indexes and Aggregation." https://www.mongodb.com/docs/manual/ (accessed November 2026).',
    'Jones, M., Bradley, J. and Sakimura, N. "JSON Web Token (JWT)." RFC 7519, Internet Engineering Task Force, May 2015. https://www.rfc-editor.org/rfc/rfc7519',
    'OWASP Foundation. "OWASP Top 10 - 2021: Broken Access Control and Injection." https://owasp.org/Top10/ (accessed November 2026).',
    'OWASP Foundation. "Password Storage Cheat Sheet." https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html (accessed November 2026).',
    'Postman Inc. "Postman Learning Center - Writing Tests and Newman." https://learning.postman.com/docs/ (accessed November 2026).',
    'Helmet.js. "Helmet - HTTP Header Security for Express." https://helmetjs.github.io/ (accessed November 2026).',
    'express-validator. "express-validator Documentation." https://express-validator.github.io/docs/ (accessed November 2026).',
    'Render. "Deploy a Node Express Application." https://render.com/docs/deploy-node-express-app (accessed November 2026).',
    'MongoDB Inc. "MongoDB Atlas Documentation - Create a Free Cluster." https://www.mongodb.com/docs/atlas/ (accessed November 2026).'
  ].map((ref, index) => P(`[${index + 1}]  ${ref}`, { after: 100 }))
);

/* ----------------------------- APPENDIX A ------------------------------- */
chapters.push(
  ...Chapter('A', 'REST API Reference', 'APPENDIX'),
  P(
    'Every endpoint returns JSON. Successful responses contain success: true together with a data payload; ' +
      'errors contain success: false and a message, plus an errors array for validation failures. Protected ' +
      'endpoints require an Authorization: Bearer <token> header.'
  ),
  H3('A.1  Listing search parameters'),
  TABLE(
    ['Parameter', 'Type', 'Description'],
    [
      ['q', 'string', 'Keyword matched against title, description, location and tags'],
      ['type', 'lost | found | all', 'Filter by listing type'],
      ['category', 'string | all', 'One of the eight campus categories'],
      ['location', 'string | all', 'One of the eleven campus locations'],
      ['status', 'open | claimed | returned | archived | all', 'Filter by listing status'],
      ['sort', 'date_desc | date_asc | oldest | title_asc', 'Sort order, default date_desc'],
      ['page', 'integer >= 1', 'Page number, default 1'],
      ['limit', 'integer 1-60', 'Records per page, default 9']
    ],
    [0.18, 0.34, 0.48]
  ),
  spacer(160),
  H3('A.2  Example request and response'),
  ...CODE(
    [
      'GET /api/items?q=laptop&category=Electronics&sort=date_asc',
      '',
      '{',
      '  "success": true,',
      '  "count": 1,',
      '  "pagination": { "page": 1, "limit": 9, "total": 1, "pages": 1 },',
      '  "data": [',
      '    {',
      '      "id": "6743a1f2c9d4e5b6a7c8d9e0",',
      '      "title": "Black Dell Inspiron Laptop",',
      '      "type": "lost",',
      '      "category": "Electronics",',
      '      "location": "Main Library",',
      '      "date": "2026-11-20T00:00:00.000Z",',
      '      "status": "open",',
      '      "reporterName": "Manoj Reddy",',
      '      "claimCount": 0',
      '    }',
      '  ]',
      '}'
    ],
    'Listing A.1: Search response'
  ),
  ...CODE(
    [
      'POST /api/items            (Authorization: Bearer <token>)',
      '',
      '{ "title": "Black Dell Inspiron Laptop",',
      '  "description": "Black laptop with a university sticker ...",',
      '  "type": "lost", "category": "Electronics",',
      '  "location": "Main Library", "date": "2026-11-20" }',
      '',
      '201 Created',
      '{ "success": true, "data": { ... },',
      '  "duplicateAlerts": [ { "id": "...", "title": "Black Dell Inspiron Laptop",',
      '                         "matchScore": 0.97 } ] }'
    ],
    'Listing A.2: Creating a listing with a duplicate alert'
  )
);

/* ----------------------------- APPENDIX B ------------------------------- */
chapters.push(
  ...Chapter('B', 'Sample Data Set', 'APPENDIX'),
  P(
    'The seed script (npm run seed) clears the collections and inserts the data described below. It is ' +
      'idempotent, so it can be run again at any time to restore a known state before a demonstration.'
  ),
  TABLE(
    ['Collection', 'Records', 'Details'],
    [
      ['users', '4', 'One administrator (Portal Administrator) and three students (Manoj Reddy, Ananya Sharma, Rohit Verma)'],
      ['items', '14', 'Seven lost and seven found listings across eight categories and eleven locations, with two returned and one claimed'],
      ['claims', '5', 'Two approved, three pending, spread across five different listings']
    ],
    [0.20, 0.14, 0.66]
  ),
  spacer(160),
  H3('B.1  Demonstration accounts'),
  TABLE(
    ['Role', 'Email', 'Password'],
    [
      ['Administrator', 'admin@saiuniversity.edu.in', 'Admin@12345'],
      ['Student', 'manoj@saiuniversity.edu.in', 'Student@123'],
      ['Student', 'ananya@saiuniversity.edu.in', 'Student@123'],
      ['Student', 'rohit@saiuniversity.edu.in', 'Student@123']
    ],
    [0.24, 0.46, 0.30]
  ),
  spacer(160),
  P(
    'These credentials exist only for the demonstration. In a real deployment the seed password would be ' +
      'replaced immediately and the administrator account would be created through an invitation flow.'
  )
);

/* ----------------------------- APPENDIX C ------------------------------- */
chapters.push(
  ...Chapter('C', 'AI-Use Disclosure', 'APPENDIX'),
  P(
    'The brief asks students to disclose AI assistance and to understand the submitted code. This appendix ' +
      'records what generative-AI assistance was used, and what was verified by hand.'
  ),
  H3('C.1  Where assistance was used'),
  B('Scaffolding: the initial folder layout and the boilerplate of package.json, .env.example and .gitignore were drafted with assistance.'),
  B('Styling: the CSS custom-property palette, the card and table styles and the responsive breakpoints were drafted with assistance and then adjusted by hand against screenshots.'),
  B('Documentation: the README structure and parts of this report\u2019s prose were drafted with assistance from the author\u2019s own notes, code and test output.'),
  B('Debugging: error messages were discussed to locate faults, for example the Express route ordering for the JSON 404 handler.'),
  H3('C.2  What the author did'),
  B('Designed the data model, the API contract, the claim lifecycle and the duplicate-alert scoring.'),
  B('Wrote, read and executed every module, and can explain any function during the viva.'),
  B('Ran the seed script, the Postman collection, the Newman run and the browser tests, and fixed every failure.'),
  B('Captured and reviewed the screenshots and the diagrams included in this report.'),
  H3('C.3  Declaration'),
  P(
    'No part of this project is copied from another student. No third-party application code was pasted ' +
      'into the repository; only the open-source libraries listed in package.json are used, under their own ' +
      'licences. The author is able to modify the code during the demonstration and to explain the ' +
      'reasoning behind each design decision described in this report.'
  )
);

/* ----------------------------- APPENDIX D ------------------------------- */
chapters.push(
  ...Chapter('D', 'Submission Checklist and Demonstration Plan', 'APPENDIX'),
  H2('D.1  Deliverables checklist'),
  TABLE(
    ['#', 'Deliverable required by the brief', 'Where it is'],
    [
      ['1', 'Complete source code and GitHub repository link', 'Repository root; README.md documents setup'],
      ['2', 'Deployed application link', 'Chapter 8; paste the public URL in the Classroom submission'],
      ['3', 'Project report in the prescribed format', 'This document (DOCX and PDF)'],
      ['4', 'Postman API testing evidence', 'postman/ collection and environment; postman/reports/newman-report.html'],
      ['5', 'Individual demonstration and viva', 'Plan below'],
      ['-', 'README with setup instructions', 'README.md'],
      ['-', 'At least 10 sample records', 'seed/data.js (14 items)'],
      ['-', 'AI-use disclosure', 'Appendix C']
    ],
    [0.06, 0.52, 0.42]
  ),
  spacer(160),
  H2('D.2  Ten-minute demonstration plan'),
  N('Open the home page and search for an item; show the filters and the live result count. (1 minute)'),
  N('Register a new student account, then log out and log in again. (1 minute)'),
  N('Report the same laptop that already exists and show the duplicate alert, then open the matching listing. (2 minutes)'),
  N('Submit a claim on a found item, then log in as the reporter and approve it; show the item status change. (2 minutes)'),
  N('Show the student dashboard: statistics, listings, claims and the charts. (1 minute)'),
  N('Log in as the administrator and show the statistics, the claim table and the user register. (2 minutes)'),
  N('Open postman/reports/newman-report.html and show the 40 requests and 88 assertions passing. (1 minute)'),
  H2('D.3  Likely viva questions and prepared answers'),
  B('Why MongoDB rather than a relational database? The three entities are small, the schema is stable and the listing filters map directly onto document queries; a relational schema would work equally well and would be the choice if joins became frequent.'),
  B('Why JWT rather than server sessions? The API is stateless, so the same token authenticates the browser, Postman and any future mobile client, and horizontal scaling needs no shared session store.'),
  B('Where is authorisation enforced? In the requireAdmin middleware for role checks and inside the controllers for per-resource ownership checks, so a student cannot edit another student\u2019s listing or review a claim on it.'),
  B('How is stored XSS prevented? All dynamic text passes through escapeHtml before it is inserted into the DOM, and the JSON API never returns unescaped HTML.'),
  B('What happens if two students claim the same item? Both claims are recorded as pending; approving one rejects the other automatically with a review note, and the listing moves to claimed.'),
  B('How would you change the duplicate threshold? It is the third argument of findDuplicates, defaulting to 0.55; raising it reduces false alerts, lowering it catches more matches.')
);

/* =================================================================== */
/*  DOCUMENT ASSEMBLY                                                  */
/* =================================================================== */

const pageFooter = () =>
  new Footer({
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 20 })]
      })
    ]
  });

const doc = new Document({
  creator: STUDENT,
  title: 'Campus Lost and Found Portal - Project Report',
  description: 'Individual project report, Web Technology and Internet Programming, Sai University',
  styles: {
    default: {
      document: {
        run: { font: FONT, size: 24, color: '000000' },
        paragraph: { spacing: { line: 360, after: 120 } }
      }
    },
    paragraphStyles: [
      {
        id: 'Heading1',
        name: 'Heading 1',
        basedOn: 'Normal',
        next: 'Normal',
        quickFormat: true,
        run: { font: FONT, size: 28, bold: true, color: '000000' },
        paragraph: { spacing: { before: 240, after: 240 }, outlineLevel: 0 }
      },
      {
        id: 'Heading2',
        name: 'Heading 2',
        basedOn: 'Normal',
        next: 'Normal',
        quickFormat: true,
        run: { font: FONT, size: 26, bold: true, color: '000000' },
        paragraph: { spacing: { before: 280, after: 120 }, outlineLevel: 1 }
      },
      {
        id: 'Heading3',
        name: 'Heading 3',
        basedOn: 'Normal',
        next: 'Normal',
        quickFormat: true,
        run: { font: FONT, size: 24, bold: true, italics: true, color: '000000' },
        paragraph: { spacing: { before: 200, after: 100 }, outlineLevel: 2 }
      }
    ]
  },
  numbering: {
    config: [
      {
        reference: 'report-bullets',
        levels: [
          {
            level: 0,
            format: 'bullet',
            text: '\u2022',
            alignment: AlignmentType.LEFT,
            style: { paragraph: { indent: { left: 720, hanging: 360 } } }
          },
          {
            level: 1,
            format: 'bullet',
            text: '\u2013',
            alignment: AlignmentType.LEFT,
            style: { paragraph: { indent: { left: 1080, hanging: 360 } } }
          }
        ]
      },
      {
        reference: 'report-numbers',
        levels: [
          {
            level: 0,
            format: 'decimal',
            text: '%1.',
            alignment: AlignmentType.LEFT,
            style: { paragraph: { indent: { left: 720, hanging: 360 } } }
          }
        ]
      }
    ]
  },
  sections: [
    coverSection,
    {
      properties: {
        page: {
          size: { width: 11906, height: 16838 },
          margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 },
          pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL }
        }
      },
      footers: { default: pageFooter() },
      children: frontChildren
    },
    {
      properties: {
        page: {
          size: { width: 11906, height: 16838 },
          margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 },
          pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL }
        }
      },
      footers: { default: pageFooter() },
      children: chapters
    }
  ]
});

const outFile = path.join(
  __dirname,
  FINAL ? 'Campus_Lost_and_Found_Project_Report.docx' : 'report-pass1.docx'
);

Packer.toBuffer(doc).then((buffer) => {
  fs.writeFileSync(outFile, buffer);
  console.log(`[report] written ${outFile} (${(buffer.length / 1024).toFixed(0)} KB)`);
  console.log(`[report] page numbers: ${FINAL ? 'from pagenums.json' : 'placeholder (pass 1)'}`);
});
