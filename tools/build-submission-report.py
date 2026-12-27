from pathlib import Path
from math import atan2, cos, sin, pi
from xml.sax.saxutils import escape

from PIL import Image, ImageDraw, ImageFont
from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.shared import Inches, Pt, RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import (
    Image as PdfImage,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table as PdfTable,
    TableStyle,
)


ROOT = Path(__file__).resolve().parents[1]
DIAGRAMS = ROOT / "diagrams"
SCREENSHOTS = ROOT / "screenshots"
TEAM = [
    ("Ebinezer Chala", "1085/16"),
    ("Kenenisa Gebi", "1747/16"),
    ("Fediwak Belay", "1231/16"),
    ("Daniel Solomon", "1007/16"),
    ("Nasir Nega", "2156/16"),
]
COLORS = {
    "ink": "#16324F",
    "muted": "#516579",
    "blue": "#DCEEFF",
    "teal": "#DDF4EF",
    "gold": "#FFF1CD",
    "rose": "#FCE4E4",
    "purple": "#EEE5FA",
    "line": "#52708A",
    "paper": "#FFFFFF",
    "canvas": "#F5F8FC",
}


def font(size, bold=False):
    base = Path(r"C:\Windows\Fonts")
    path = base / ("arialbd.ttf" if bold else "arial.ttf")
    try:
        return ImageFont.truetype(str(path), size)
    except OSError:
        return ImageFont.load_default()


def centered(draw, xy, text, use_font, fill=COLORS["ink"]):
    draw.text(xy, text, font=use_font, fill=fill, anchor="mm")


def arrow(draw, points, color=COLORS["line"], width=4, dashed=False):
    for start, end in zip(points, points[1:]):
        if dashed:
            x1, y1 = start
            x2, y2 = end
            length = max(1, int(((x2 - x1) ** 2 + (y2 - y1) ** 2) ** 0.5))
            for offset in range(0, length, 22):
                t1 = offset / length
                t2 = min((offset + 12) / length, 1)
                draw.line(
                    (x1 + (x2 - x1) * t1, y1 + (y2 - y1) * t1,
                     x1 + (x2 - x1) * t2, y1 + (y2 - y1) * t2),
                    fill=color, width=width,
                )
        else:
            draw.line((start, end), fill=color, width=width)
    x1, y1 = points[-2]
    x2, y2 = points[-1]
    angle = atan2(y2 - y1, x2 - x1)
    head = 18
    left = (x2 - head * cos(angle - pi / 6), y2 - head * sin(angle - pi / 6))
    right = (x2 - head * cos(angle + pi / 6), y2 - head * sin(angle + pi / 6))
    draw.polygon([(x2, y2), left, right], fill=color)


def label(draw, xy, text, size=20, fill=COLORS["ink"]):
    use_font = font(size, True)
    box = draw.textbbox(xy, text, font=use_font, anchor="mm")
    pad = 8
    draw.rounded_rectangle(
        (box[0] - pad, box[1] - pad, box[2] + pad, box[3] + pad),
        radius=7, fill=COLORS["paper"], outline="#CAD5E0", width=1,
    )
    centered(draw, xy, text, use_font, fill)


def actor(draw, x, y, name):
    color = COLORS["ink"]
    draw.ellipse((x - 22, y - 72, x + 22, y - 28), outline=color, width=5)
    draw.line((x, y - 28, x, y + 45), fill=color, width=5)
    draw.line((x - 38, y, x + 38, y), fill=color, width=5)
    draw.line((x, y + 45, x - 35, y + 92), fill=color, width=5)
    draw.line((x, y + 45, x + 35, y + 92), fill=color, width=5)
    centered(draw, (x, y + 125), name, font(22, True))


def make_use_case():
    image = Image.new("RGB", (1800, 1120), COLORS["canvas"])
    draw = ImageDraw.Draw(image)
    centered(draw, (900, 55), "Photo Gallery - Use-Case Diagram", font(38, True))
    draw.rounded_rectangle((330, 135, 1740, 1050), radius=28, outline=COLORS["ink"], width=4, fill="#FFFFFF")
    draw.text((365, 153), "Photo Gallery Web System", font=font(24, True), fill=COLORS["ink"])

    actor(draw, 155, 265, "Visitor")
    actor(draw, 155, 690, "Signed-in user")

    use_cases = [
        (1240, 245, "Register / sign in"),
        (1240, 355, "Browse and search gallery"),
        (1240, 465, "Upload image / files"),
        (1240, 575, "View and manage photos"),
        (1240, 685, "Manage albums and folders"),
        (1240, 795, "Comment on photos"),
        (1240, 905, "View storage usage / bin / restore"),
    ]
    for x, y, text in use_cases:
        draw.ellipse((x - 270, y - 45, x + 270, y + 45), fill="#EAF3FF", outline="#3972A5", width=3)
        centered(draw, (x, y), text, font(23, True))

    # A shared association trunk keeps the signed-in-user connections readable.
    draw.line(((193, 265), (970, 245)), fill=COLORS["line"], width=3)
    draw.line(((193, 690), (440, 690)), fill=COLORS["line"], width=3)
    draw.line(((440, 355), (440, 905)), fill=COLORS["line"], width=3)
    for _, y, _ in use_cases[1:]:
        draw.line(((440, y), (970, y)), fill=COLORS["line"], width=3)

    draw.text((365, 985), "Authentication and ownership checks protect user-specific actions.", font=font(20), fill=COLORS["muted"])
    image.save(DIAGRAMS / "use-case-diagram.png")


def draw_entity(draw, x, y, width, title, fields, color):
    row_height = 34
    header = 54
    height = header + len(fields) * row_height + 18
    draw.rounded_rectangle((x, y, x + width, y + height), radius=15, fill="#FFFFFF", outline=COLORS["ink"], width=3)
    draw.rounded_rectangle((x + 2, y + 2, x + width - 2, y + header), radius=13, fill=color, outline=color)
    draw.rectangle((x + 2, y + header - 14, x + width - 2, y + header), fill=color)
    centered(draw, (x + width / 2, y + header / 2), title, font(27, True))
    for index, field in enumerate(fields):
        draw.text((x + 22, y + header + 12 + index * row_height), field, font=font(19), fill=COLORS["ink"])
    return height


def make_er():
    image = Image.new("RGB", (1900, 1510), COLORS["canvas"])
    draw = ImageDraw.Draw(image)
    centered(draw, (950, 55), "Photo Gallery - Entity Relationship Diagram", font(38, True))

    users_h = draw_entity(draw, 65, 195, 440, "USERS", [
        "PK  id : INT",
        "UQ  username : VARCHAR(50)",
        "UQ  email : VARCHAR(100)",
        "    password : VARCHAR(255)",
        "    fullName : VARCHAR(100)",
        "    profilePicture : VARCHAR(255)",
        "    storageQuotaBytes : BIGINT",
        "    createdAt, updatedAt",
    ], "#DCEEFF")
    folders_h = draw_entity(draw, 650, 195, 450, "FOLDERS", [
        "PK  id : INT",
        "FK  userId -> users.id",
        "    name : VARCHAR(100)",
        "    capacityBytes : BIGINT",
        "    isHighlighted, isDefault : BOOL",
        "    createdAt, updatedAt",
    ], "#DDF4EF")
    photos_h = draw_entity(draw, 1260, 195, 560, "PHOTOS", [
        "PK  id : INT",
        "FK  userId -> users.id",
        "FK  albumId -> albums.id (nullable)",
        "FK  folderId -> folders.id (nullable)",
        "    title : VARCHAR(100)",
        "    description : TEXT",
        "    filename : VARCHAR(255)",
        "    filepath : VARCHAR(500)",
        "    filesize : INT, mimetype",
        "    originalName : VARCHAR(255)",
        "    tags : VARCHAR(255)",
        "    isPublic : BOOL, category",
        "    isFavorite : BOOL",
        "    deletedAt, createdAt, updatedAt",
    ], "#FFF1CD")
    albums_h = draw_entity(draw, 650, 790, 450, "ALBUMS", [
        "PK  id : INT",
        "FK  userId -> users.id",
        "FK  coverPhotoId -> photos.id (nullable)",
        "    name, description, location",
        "    isPublic : BOOL",
        "    eventDate : DATE",
        "    createdAt, updatedAt",
    ], "#EEE5FA")
    comments_h = draw_entity(draw, 1260, 950, 560, "COMMENTS", [
        "PK  id : INT",
        "FK  photoId -> photos.id",
        "FK  userId -> users.id",
        "    content : TEXT (1-1000 chars)",
        "    createdAt, updatedAt",
    ], "#FCE4E4")

    # Core one-to-many associations.
    arrow(draw, [(505, 345), (650, 345)])
    label(draw, (578, 315), "1 : N")
    arrow(draw, [(1100, 390), (1260, 390)])
    label(draw, (1180, 360), "1 : N")
    arrow(draw, [(285, 195), (285, 110), (1540, 110), (1540, 195)])
    label(draw, (900, 110), "users 1 : N photos")
    arrow(draw, [(285, 195 + users_h), (285, 790)])
    label(draw, (340, 720), "1 : N")
    arrow(draw, [(505, 500), (585, 500), (585, 790), (650, 790)])
    label(draw, (575, 760), "1 : N")
    arrow(draw, [(1100, 850), (1260, 700)])
    label(draw, (1178, 800), "albumId 1 : N")
    arrow(draw, [(1540, 195 + photos_h), (1540, 950)])
    label(draw, (1600, 910), "1 : N")
    arrow(draw, [(1100, 1010), (1240, 1010), (1240, 730), (1260, 730)], dashed=True)
    label(draw, (1180, 1010), "cover photo (optional)", size=15)
    arrow(draw, [(450, 195 + users_h), (520, 195 + users_h), (520, 1320), (1540, 1320), (1540, 1192)])
    label(draw, (900, 1286), "users 1 : N comments")

    draw.text((65, 1395), "PK = primary key; FK = foreign key; UQ = unique. All tables use createdAt and updatedAt.", font=font(20), fill=COLORS["muted"])
    draw.text((65, 1430), "Photo.albumId and Photo.folderId are nullable. Album.coverPhotoId is an optional reference to a photo.", font=font(20), fill=COLORS["muted"])
    image.save(DIAGRAMS / "er-diagram.png")


def box(draw, bounds, title, lines, fill):
    x1, y1, x2, y2 = bounds
    draw.rounded_rectangle(bounds, radius=20, fill=fill, outline=COLORS["ink"], width=3)
    centered(draw, ((x1 + x2) / 2, y1 + 36), title, font(25, True))
    for index, text in enumerate(lines):
        centered(draw, ((x1 + x2) / 2, y1 + 82 + index * 32), text, font(19))


def make_architecture():
    image = Image.new("RGB", (1900, 1120), COLORS["canvas"])
    draw = ImageDraw.Draw(image)
    centered(draw, (950, 55), "Photo Gallery - LocalStack AWS Architecture", font(38, True))
    draw.rounded_rectangle((45, 130, 1855, 1045), radius=28, fill="#FBFDFF", outline="#7890A6", width=4)
    draw.text((75, 145), "Developer computer - Docker Compose network (local only)", font=font(23, True), fill=COLORS["muted"])

    box(draw, (90, 350, 345, 505), "Browser", ["User interface", "localhost"], "#FFFFFF")
    box(draw, (430, 280, 765, 470), "Frontend container", ["React + Vite", "Port 3000"], COLORS["blue"])
    box(draw, (835, 280, 1180, 470), "Backend container", ["Express REST API", "Port 5000"], COLORS["teal"])
    box(draw, (845, 650, 1170, 825), "MySQL container", ["MySQL 8", "Port 3306"], COLORS["gold"])

    draw.rounded_rectangle((1280, 190, 1815, 990), radius=24, fill="#F4F0FB", outline="#73579B", width=4)
    centered(draw, (1548, 220), "LocalStack (localhost:4566)", font(27, True), "#563D79")
    box(draw, (1330, 275, 1765, 410), "S3 - private bucket", ["photo-gallery-uploads", "uploads/ and thumbnails/"], COLORS["blue"])
    box(draw, (1330, 465, 1765, 600), "Lambda", ["photo-gallery-thumbnail", "Jimp creates JPEG thumbnails"], COLORS["teal"])
    box(draw, (1330, 655, 1765, 775), "IAM + CloudWatch Logs", ["Simulated role/policy and logs"], COLORS["gold"])
    box(draw, (1330, 825, 1765, 950), "EC2 / EBS simulation", ["Records only - no VM or disk"], COLORS["rose"])

    arrow(draw, [(345, 425), (430, 375)])
    label(draw, (378, 385), "HTTP")
    arrow(draw, [(765, 375), (835, 375)])
    label(draw, (800, 342), "API")
    arrow(draw, [(1008, 470), (1008, 650)])
    label(draw, (1070, 560), "SQL")
    arrow(draw, [(1180, 330), (1280, 330)])
    label(draw, (1230, 295), "S3 API")
    arrow(draw, [(1330, 365), (1260, 365), (1260, 520), (1330, 520)])
    label(draw, (1260, 445), "S3 event")
    arrow(draw, [(1330, 555), (1260, 555), (1260, 390), (1330, 390)])
    label(draw, (1265, 610), "Put thumbnail")
    arrow(draw, [(1548, 600), (1548, 655)])
    label(draw, (1625, 630), "logs")
    draw.text((80, 970), "LocalStack emulates AWS APIs. It does not create paid AWS resources.", font=font(22, True), fill=COLORS["ink"])
    draw.text((80, 1007), "MySQL replaces RDS for this assignment. EC2 and EBS IDs are simulation records only.", font=font(20), fill=COLORS["muted"])
    image.save(DIAGRAMS / "aws-localstack-architecture.png")


def make_diagrams():
    DIAGRAMS.mkdir(parents=True, exist_ok=True)
    make_use_case()
    make_er()
    make_architecture()


def add_page_number(paragraph):
    paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = paragraph.add_run()
    begin = OxmlElement("w:fldChar")
    begin.set(qn("w:fldCharType"), "begin")
    instruction = OxmlElement("w:instrText")
    instruction.set(qn("xml:space"), "preserve")
    instruction.text = "PAGE"
    end = OxmlElement("w:fldChar")
    end.set(qn("w:fldCharType"), "end")
    run._r.append(begin)
    run._r.append(instruction)
    run._r.append(end)


def shade_cell(cell, fill):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:fill"), fill)
    tc_pr.append(shd)


def build_docx():
    doc = Document()
    section = doc.sections[0]
    section.top_margin = Inches(0.65)
    section.bottom_margin = Inches(0.65)
    section.left_margin = Inches(0.75)
    section.right_margin = Inches(0.75)
    section.header_distance = Inches(0.3)
    section.footer_distance = Inches(0.3)

    styles = doc.styles
    styles["Normal"].font.name = "Arial"
    styles["Normal"].font.size = Pt(10)
    for name, size, color in [
        ("Title", 28, "16324F"),
        ("Heading 1", 18, "16324F"),
        ("Heading 2", 13, "246B8E"),
    ]:
        styles[name].font.name = "Arial"
        styles[name].font.size = Pt(size)
        styles[name].font.bold = True
        styles[name].font.color.rgb = RGBColor.from_string(color)

    header = section.header.paragraphs[0]
    header.text = "PHOTO GALLERY | LOCALSTACK COURSE PROJECT"
    header.style = styles["Caption"]
    header.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    add_page_number(section.footer.paragraphs[0])

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(100)
    run = p.add_run("CLOUD COMPUTING PROJECT REPORT")
    run.bold = True
    run.font.name = "Arial"
    run.font.size = Pt(27)
    run.font.color.rgb = RGBColor(22, 50, 79)
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run("Photo Gallery with LocalStack AWS Simulation")
    run.font.size = Pt(19)
    run.font.color.rgb = RGBColor(36, 107, 142)
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(24)
    p.add_run("Verified locally on 27 December 2026\n").bold = True
    p.add_run("No paid AWS services or live AWS deployment are claimed.")
    doc.add_paragraph()
    table = doc.add_table(rows=1, cols=2)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.style = "Light Shading Accent 1"
    table.rows[0].cells[0].text = "Team member"
    table.rows[0].cells[1].text = "Student ID"
    for name, student_id in TEAM:
        cells = table.add_row().cells
        cells[0].text = name
        cells[1].text = student_id
    for row in table.rows:
        for cell in row.cells:
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
    note = doc.add_paragraph()
    note.alignment = WD_ALIGN_PARAGRAPH.CENTER
    note.paragraph_format.space_before = Pt(20)
    note.add_run("Submission note: record and attach the required 5-7 minute demonstration video.").italic = True
    doc.add_page_break()

    def heading(text, level=1):
        doc.add_heading(text, level=level)

    def para(text):
        doc.add_paragraph(text)

    def bullet(text):
        doc.add_paragraph(text, style="List Bullet")

    def table(headers, rows):
        t = doc.add_table(rows=1, cols=len(headers))
        t.style = "Light Shading Accent 1"
        t.alignment = WD_TABLE_ALIGNMENT.CENTER
        for cell, value in zip(t.rows[0].cells, headers):
            cell.text = value
            shade_cell(cell, "DCEEFF")
        for row in rows:
            cells = t.add_row().cells
            for cell, value in zip(cells, row):
                cell.text = value
        return t

    def picture(path, width=6.4, caption=None):
        path = ROOT / path
        if path.exists():
            p = doc.add_paragraph()
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p.add_run().add_picture(str(path), width=Inches(width))
            if caption:
                c = doc.add_paragraph(caption, style="Caption")
                c.alignment = WD_ALIGN_PARAGRAPH.CENTER

    heading("Executive summary")
    para(
        "Photo Gallery is a full-stack web application that lets authenticated users manage photos, "
        "albums, comments, and folders. The application uses a React frontend, an Express API, "
        "Sequelize, and MySQL. For this course submission, AWS-style storage and event processing "
        "are demonstrated with LocalStack rather than a paid AWS account."
    )
    para(
        "The latest recorded end-to-end run uploaded a PNG through the API to a private LocalStack "
        "S3 bucket. The S3 upload event invoked the thumbnail Lambda; the matching execution log "
        "reported status created, and an HTTP 200 download returned the generated JPEG. MySQL is a "
        "separate Docker service. EC2 and EBS are simulated resource records, not a server or disk."
    )

    heading("1. Introduction and problem statement")
    para(
        "Digital photos are often scattered across devices and difficult to organize or share. "
        "Photo Gallery provides a web interface and API for authenticated users to upload, find, "
        "organize, and manage image files. The cloud-computing project demonstrates the application "
        "and an event-driven object-storage workflow while keeping all infrastructure local."
    )
    heading("2. Objectives and scope")
    for item in [
        "Provide user registration, login, and authenticated access to personal content.",
        "Support photo and file uploads, photo metadata management, albums, folders, and comments.",
        "Store uploaded photo objects in a private S3-compatible bucket and expose temporary download URLs.",
        "Trigger an image-resizing Lambda when an object is uploaded under the uploads/ prefix.",
        "Demonstrate IAM permissions, logs, and EC2/EBS records in LocalStack.",
        "Run MySQL separately in Docker in place of the RDS service for the assignment.",
    ]:
        bullet(item)
    para(
        "Out of scope: a real AWS deployment, real RDS, a live EC2 server, a real EBS disk, a public "
        "production endpoint, and cloud billing estimates for resources that were not provisioned."
    )

    heading("3. Requirements")
    heading("3.1 Functional requirements", 2)
    for item in [
        "Register and sign in; update a user profile.",
        "Upload, list, search, update, and delete photos, with visibility and ownership checks.",
        "Create, update, delete, and organize albums; assign photos and select a cover image.",
        "Create and manage folders; upload multiple files; view storage use and restore trashed files.",
        "Create, list, update, and delete comments subject to access rules.",
        "Store photo objects in S3 and generate JPEG thumbnails from upload events.",
    ]:
        bullet(item)
    heading("3.2 Non-functional requirements", 2)
    for item in [
        "The browser communicates with the API; application code communicates with the database.",
        "The S3 bucket is private and public access is blocked.",
        "IAM permissions are limited to the simulation resources required by the Lambda.",
        "Local setup and verification are reproducible from Windows PowerShell and Docker Compose.",
        "No real AWS credential, paid resource, or LocalStack auth token is committed to the project.",
    ]:
        bullet(item)

    heading("4. System design")
    heading("4.1 Local AWS architecture", 2)
    picture("diagrams/aws-localstack-architecture.png", 6.55, "Figure 1. Local Docker/LocalStack architecture; EC2 and EBS are simulations.")
    para(
        "The browser reaches the Vite frontend on localhost:3000. The frontend calls the Express API "
        "on localhost:5000. The API reads and writes relational data in MySQL and uploads image "
        "objects to LocalStack S3 through the edge endpoint on port 4566. A matching S3 object-created "
        "event invokes Lambda. The function reads the original image, creates a JPEG thumbnail, "
        "writes it under thumbnails/, and records execution output in LocalStack CloudWatch Logs."
    )
    para(
        "The LocalStack EC2 API contains a simulated t2.micro instance, an 8 GiB gp2 volume, and a "
        "completed snapshot. These identifiers are emulator records only; the API and database run "
        "in local containers, not on that simulated instance."
    )

    heading("4.2 Use cases", 2)
    picture("diagrams/use-case-diagram.png", 6.55, "Figure 2. Visitor registration and authenticated-user use cases.")
    para(
        "The diagram distinguishes a visitor, who can register or sign in, from an authenticated "
        "user, who can use gallery, upload, album, folder, comment, and storage-management functions. "
        "The API applies authentication, ownership, and privacy checks to the protected operations."
    )

    heading("4.3 Data model", 2)
    picture("diagrams/er-diagram.png", 6.55, "Figure 3. ER model derived from the Sequelize models and associations.")
    table(
        ["Entity", "Primary / foreign keys", "Important attributes"],
        [
            ("users", "PK id", "username and email (unique), password hash, fullName, profilePicture, storageQuotaBytes, timestamps"),
            ("photos", "PK id; FK userId; nullable FK albumId and folderId", "title, description, filename, filepath, filesize, mimetype, tags, isPublic, category, isFavorite, deletedAt, timestamps"),
            ("albums", "PK id; FK userId; nullable FK coverPhotoId", "name, description, isPublic, location, eventDate, timestamps"),
            ("folders", "PK id; FK userId", "name, capacityBytes, isHighlighted, isDefault, timestamps"),
            ("comments", "PK id; FK photoId and userId", "content, timestamps"),
        ],
    )
    para(
        "Each user can own multiple photos, albums, folders, and comments. A photo belongs to one "
        "user and can optionally be assigned to an album and folder. A photo can have many comments. "
        "Album.coverPhotoId optionally references a photo. Passwords are hashed by the User model "
        "before persistence."
    )

    heading("5. Implementation")
    heading("5.1 Application and database", 2)
    para(
        "The frontend is React/Vite. The Node.js/Express API exposes authenticated REST routes for "
        "users, photos, albums, comments, folders, files, and storage summaries. Sequelize maps the "
        "models to MySQL tables. The backend upload path validates file data, records metadata, and "
        "uses S3-backed storage when USE_S3=true."
    )
    heading("5.2 S3 and Lambda processing", 2)
    for item in [
        "Bucket: photo-gallery-uploads; all four S3 public-access-block settings are enabled.",
        "Trigger: s3:ObjectCreated:* filtered to the uploads/ key prefix.",
        "Function: photo-gallery-thumbnail, Node.js 20, Jimp-based JPEG resize.",
        "Output: thumbnails/uploads/<source-name>-thumbnail.jpg; output is outside the trigger prefix.",
        "Observed test object: source PNG 216,406 bytes; resulting JPEG 17,815 bytes.",
    ]:
        bullet(item)
    heading("5.3 IAM, logging, EC2 and EBS", 2)
    para(
        "LocalStack contains photo-gallery-lambda-role and photo-gallery-ec2-role. The Lambda policy "
        "allows the S3 object operations and logging actions needed for this workflow. CloudWatch "
        "Logs records the matching successful invocation. The simulated EC2 instance was reported "
        "as running (t2.micro, AMI ami-12345678); its simulated volume is 8 GiB gp2 and in-use; the "
        "simulated snapshot reached completed. These are not real cloud resources."
    )

    heading("6. Security and cost")
    for item in [
        "S3 public access is blocked; the backend returns temporary presigned URLs for downloads.",
        "The API uses bcrypt password hashing, JWT authentication, request validation, and ownership checks.",
        "LocalStack test credentials and the Compose JWT value are development-only; they must not be used in production.",
        "No paid AWS resource was deployed. MySQL runs locally instead of RDS; EC2 and EBS are simulated.",
        "The only compute/storage cost for the demonstrated setup is local computer and Docker resource use; no AWS bill is incurred by these simulation resources.",
    ]:
        bullet(item)
    para(
        "The Compose configuration sets LocalStack PERSISTENCE=0. Recreating the LocalStack container "
        "may lose emulated objects; the ready hook recreates configured resources, but test uploads "
        "must be repeated to produce fresh evidence. The MySQL data volume is separate."
    )

    heading("7. Testing and verification")
    table(
        ["Check", "Observed result", "Evidence"],
        [
            ("Docker Compose services", "db, localstack, backend, frontend running; LocalStack and MySQL healthy", "localstack-simulation-output.txt"),
            ("LocalStack APIs", "S3, Lambda, IAM, and EC2 reported running", "localstack-simulation-output.txt; LocalStack health screenshot"),
            ("Database", "MySQL query succeeded; schema tables were present", "localstack-simulation-output.txt"),
            ("API and frontend", "Both returned HTTP 200", "localstack-simulation-output.txt; application screenshots"),
            ("Private S3 upload", "Source PNG present; all four public-access-block values true", "localstack-simulation-output.txt"),
            ("S3 to Lambda integration", "Matching log for uploaded key reported status created", "localstack-simulation-output.txt"),
            ("Thumbnail retrieval", "JPEG metadata present; download HTTP 200, 17,815 bytes", "localstack-simulation-output.txt"),
            ("Simulated EC2/EBS", "Instance, 8 GiB gp2 volume, and completed snapshot listed", "localstack-simulation-output.txt"),
            ("Lambda unit suite", "2 passed, 0 failed", "submission-test-results.txt"),
            ("Backend API integration suite", "6 passed, 0 failed", "submission-test-results.txt"),
        ],
    )
    para(
        "The end-to-end evidence was captured by running simulate-localstack.ps1. It ended with "
        "RESULT: THUMBNAIL CREATED and exit code 0. Test results above are from actual commands "
        "executed against the running local stack."
    )

    heading("8. Challenges, limitations, and future work")
    for item in [
        "LocalStack is an emulator; its EC2/EBS records do not host the API and do not represent real infrastructure.",
        "MySQL in Docker replaces RDS; managed database features are not tested.",
        "LocalStack PERSISTENCE=0 means uploaded test objects may disappear if its container is recreated.",
        "A Sequelize initialization-order issue was corrected by loading Folder before Photo so the folder table exists before the photos foreign key is synchronized.",
        "Future work: capture the required 5-7 minute demo, complete member contribution details, and optionally add migration-based schema versioning and more UI/API end-to-end tests.",
    ]:
        bullet(item)

    heading("9. Conclusion")
    para(
        "The existing Photo Gallery was preserved and extended for a local AWS simulation. The latest "
        "recorded run verified the Docker services, MySQL, API, frontend, private S3 bucket, S3 event, "
        "Lambda thumbnail generation, IAM and EC2/EBS simulation records. The work meets the course's "
        "LocalStack path without claiming a paid or live AWS deployment."
    )

    heading("10. Team and individual contributions")
    para(
        "The five-person roster below was supplied by the team. Member-specific work allocations were "
        "not verified when this report was prepared. Complete these fields truthfully with the members "
        "before submission; assignments are intentionally not invented."
    )
    table(
        ["Member", "Student ID", "Verified individual contribution"],
        [(name, student_id, "Not supplied - confirm actual work before submission.") for name, student_id in TEAM],
    )

    heading("Appendix A. Submission evidence")
    for item in [
        "localstack-simulation-output.txt - actual PowerShell simulation transcript.",
        "submission-test-results.txt - actual Lambda and backend test outputs.",
        "screenshots/Verification-localstack-health.png - LocalStack health API screenshot.",
        "screenshots/Verification-backend-health.png - backend health screenshot.",
        "screenshots/Verification-frontend-gallery.png - gallery UI screenshot.",
        "screenshots/Verification-frontend-upload.png - upload UI screenshot.",
        "diagrams/ - use-case, ER, and LocalStack architecture diagrams.",
    ]:
        bullet(item)
    heading("Appendix B. Application and service screenshots")
    picture("screenshots/Verification-localstack-health.png", 6.3, "Figure 4. Actual LocalStack health API response from the running emulator.")
    picture("screenshots/Verification-backend-health.png", 6.3, "Figure 5. Backend health endpoint.")
    picture("screenshots/Verification-frontend-gallery.png", 6.3, "Figure 6. Photo Gallery application.")
    picture("screenshots/Verification-frontend-upload.png", 6.3, "Figure 7. Photo upload interface.")
    para(
        "The course guideline also requests a 5-7 minute application demonstration video. The team "
        "must record and include that video separately; it is not part of this report-generation output."
    )

    doc.save(ROOT / "REPORT.docx")


def build_pdf():
    output = ROOT / "REPORT.pdf"
    doc = SimpleDocTemplate(
        str(output), pagesize=A4,
        rightMargin=0.62 * inch, leftMargin=0.62 * inch,
        topMargin=0.68 * inch, bottomMargin=0.65 * inch,
        title="Photo Gallery LocalStack Project Report",
        author="Photo Gallery project team",
    )
    base = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "ReportTitle", parent=base["Title"], fontName="Helvetica-Bold",
        fontSize=25, leading=31, textColor=colors.HexColor(COLORS["ink"]),
        alignment=TA_CENTER, spaceAfter=20,
    )
    subtitle_style = ParagraphStyle(
        "ReportSubtitle", parent=base["Normal"], fontSize=17, leading=23,
        textColor=colors.HexColor("#246B8E"), alignment=TA_CENTER, spaceAfter=24,
    )
    h1 = ParagraphStyle(
        "Section", parent=base["Heading1"], fontSize=16, leading=21,
        textColor=colors.HexColor(COLORS["ink"]), spaceBefore=12, spaceAfter=8,
    )
    h2 = ParagraphStyle(
        "Subsection", parent=base["Heading2"], fontSize=12, leading=16,
        textColor=colors.HexColor("#246B8E"), spaceBefore=8, spaceAfter=5,
    )
    body = ParagraphStyle("ReportBody", parent=base["BodyText"], fontSize=9.1, leading=13, spaceAfter=6)
    small = ParagraphStyle("Small", parent=body, fontSize=7.2, leading=9)
    centered_style = ParagraphStyle("Centered", parent=body, alignment=TA_CENTER)

    def p(text, style=body):
        return Paragraph(escape(text).replace("\n", "<br/>"), style)

    def bullet_list(items):
        from reportlab.platypus import ListFlowable, ListItem
        return ListFlowable(
            [ListItem(p(text), leftIndent=10) for text in items],
            bulletType="bullet", leftIndent=18, bulletFontSize=7, spaceAfter=6,
        )

    def table(headers, rows, widths=None):
        data = [[p(value, small) for value in headers]]
        data.extend([[p(value, small) for value in row] for row in rows])
        t = PdfTable(data, colWidths=widths, repeatRows=1, hAlign="LEFT")
        t.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#DCEEFF")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.HexColor(COLORS["ink"])),
            ("GRID", (0, 0), (-1, -1), 0.35, colors.HexColor("#B7C7D5")),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (-1, -1), 5),
            ("RIGHTPADDING", (0, 0), (-1, -1), 5),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ]))
        return t

    story = [
        Spacer(1, 1.0 * inch),
        Paragraph("CLOUD COMPUTING PROJECT REPORT", title_style),
        Paragraph("Photo Gallery with LocalStack AWS Simulation", subtitle_style),
        p("Verified locally on 27 December 2026", centered_style),
        p("No paid AWS services or live AWS deployment are claimed.", centered_style),
        Spacer(1, 0.22 * inch),
        table(["Team member", "Student ID"], TEAM, [3.5 * inch, 2.0 * inch]),
        Spacer(1, 0.3 * inch),
        p("Submission note: record and attach the required 5-7 minute demonstration video.", centered_style),
        PageBreak(),
    ]

    def H(text, level=1):
        story.append(Paragraph(escape(text), h1 if level == 1 else h2))

    def P(text):
        story.append(p(text))

    def B(items):
        story.append(bullet_list(items))

    def T(headers, rows, widths=None):
        story.append(table(headers, rows, widths))
        story.append(Spacer(1, 7))

    def I(path, caption):
        path = ROOT / path
        if path.exists():
            im = Image.open(path)
            max_w = 6.85 * inch
            max_h = 8.0 * inch
            scale = min(max_w / im.width, max_h / im.height)
            story.append(PdfImage(str(path), width=im.width * scale, height=im.height * scale))
            story.append(p(caption, centered_style))

    H("Executive summary")
    P("Photo Gallery is a full-stack web application that lets authenticated users manage photos, albums, comments, and folders. The application uses a React frontend, an Express API, Sequelize, and MySQL. For this course submission, AWS-style storage and event processing are demonstrated with LocalStack rather than a paid AWS account.")
    P("The latest recorded end-to-end run uploaded a PNG through the API to a private LocalStack S3 bucket. The S3 upload event invoked the thumbnail Lambda; the matching execution log reported status created, and an HTTP 200 download returned the generated JPEG. MySQL is a separate Docker service. EC2 and EBS are simulated resource records, not a server or disk.")

    H("1. Introduction and problem statement")
    P("Digital photos are often scattered across devices and difficult to organize or share. Photo Gallery provides a web interface and API for authenticated users to upload, find, organize, and manage image files. The cloud-computing project demonstrates the application and an event-driven object-storage workflow while keeping all infrastructure local.")
    H("2. Objectives and scope")
    B([
        "Provide user registration, login, and authenticated access to personal content.",
        "Support photo and file uploads, photo metadata management, albums, folders, and comments.",
        "Store uploaded photo objects in a private S3-compatible bucket and expose temporary download URLs.",
        "Trigger an image-resizing Lambda when an object is uploaded under the uploads/ prefix.",
        "Demonstrate IAM permissions, logs, and EC2/EBS records in LocalStack.",
        "Run MySQL separately in Docker in place of the RDS service for the assignment.",
    ])
    P("Out of scope: a real AWS deployment, real RDS, a live EC2 server, a real EBS disk, a public production endpoint, and cloud billing estimates for resources that were not provisioned.")

    H("3. Requirements")
    H("3.1 Functional requirements", 2)
    B([
        "Register and sign in; update a user profile.",
        "Upload, list, search, update, and delete photos, with visibility and ownership checks.",
        "Create, update, delete, and organize albums; assign photos and select a cover image.",
        "Create and manage folders; upload multiple files; view storage use and restore trashed files.",
        "Create, list, update, and delete comments subject to access rules.",
        "Store photo objects in S3 and generate JPEG thumbnails from upload events.",
    ])
    H("3.2 Non-functional requirements", 2)
    B([
        "The browser communicates with the API; application code communicates with the database.",
        "The S3 bucket is private and public access is blocked.",
        "IAM permissions are limited to the simulation resources required by the Lambda.",
        "Local setup and verification are reproducible from Windows PowerShell and Docker Compose.",
        "No real AWS credential, paid resource, or LocalStack auth token is committed to the project.",
    ])

    H("4. System design")
    H("4.1 Local AWS architecture", 2)
    I("diagrams/aws-localstack-architecture.png", "Figure 1. Local Docker/LocalStack architecture; EC2 and EBS are simulations.")
    P("The browser reaches the Vite frontend on localhost:3000. The frontend calls the Express API on localhost:5000. The API reads and writes relational data in MySQL and uploads image objects to LocalStack S3 through the edge endpoint on port 4566. A matching S3 object-created event invokes Lambda. The function reads the original image, creates a JPEG thumbnail, writes it under thumbnails/, and records execution output in LocalStack CloudWatch Logs.")
    P("The LocalStack EC2 API contains a simulated t2.micro instance, an 8 GiB gp2 volume, and a completed snapshot. These identifiers are emulator records only; the API and database run in local containers, not on that simulated instance.")
    H("4.2 Use cases", 2)
    I("diagrams/use-case-diagram.png", "Figure 2. Visitor registration and authenticated-user use cases.")
    P("The diagram distinguishes a visitor, who can register or sign in, from an authenticated user, who can use gallery, upload, album, folder, comment, and storage-management functions. The API applies authentication, ownership, and privacy checks to the protected operations.")
    H("4.3 Data model", 2)
    I("diagrams/er-diagram.png", "Figure 3. ER model derived from the Sequelize models and associations.")
    T(
        ["Entity", "Primary / foreign keys", "Important attributes"],
        [
            ("users", "PK id", "username and email (unique), password hash, fullName, profilePicture, storageQuotaBytes, timestamps"),
            ("photos", "PK id; FK userId; nullable FK albumId and folderId", "title, description, filename, filepath, filesize, mimetype, tags, isPublic, category, isFavorite, deletedAt, timestamps"),
            ("albums", "PK id; FK userId; nullable FK coverPhotoId", "name, description, isPublic, location, eventDate, timestamps"),
            ("folders", "PK id; FK userId", "name, capacityBytes, isHighlighted, isDefault, timestamps"),
            ("comments", "PK id; FK photoId and userId", "content, timestamps"),
        ],
        [0.8 * inch, 2.0 * inch, 3.9 * inch],
    )
    P("Each user can own multiple photos, albums, folders, and comments. A photo belongs to one user and can optionally be assigned to an album and folder. A photo can have many comments. Album.coverPhotoId optionally references a photo. Passwords are hashed by the User model before persistence.")

    H("5. Implementation")
    H("5.1 Application and database", 2)
    P("The frontend is React/Vite. The Node.js/Express API exposes authenticated REST routes for users, photos, albums, comments, folders, files, and storage summaries. Sequelize maps the models to MySQL tables. The backend upload path validates file data, records metadata, and uses S3-backed storage when USE_S3=true.")
    H("5.2 S3 and Lambda processing", 2)
    B([
        "Bucket: photo-gallery-uploads; all four S3 public-access-block settings are enabled.",
        "Trigger: s3:ObjectCreated:* filtered to the uploads/ key prefix.",
        "Function: photo-gallery-thumbnail, Node.js 20, Jimp-based JPEG resize.",
        "Output: thumbnails/uploads/<source-name>-thumbnail.jpg; output is outside the trigger prefix.",
        "Observed test object: source PNG 216,406 bytes; resulting JPEG 17,815 bytes.",
    ])
    H("5.3 IAM, logging, EC2 and EBS", 2)
    P("LocalStack contains photo-gallery-lambda-role and photo-gallery-ec2-role. The Lambda policy allows the S3 object operations and logging actions needed for this workflow. CloudWatch Logs records the matching successful invocation. The simulated EC2 instance was reported as running (t2.micro, AMI ami-12345678); its simulated volume is 8 GiB gp2 and in-use; the simulated snapshot reached completed. These are not real cloud resources.")

    H("6. Security and cost")
    B([
        "S3 public access is blocked; the backend returns temporary presigned URLs for downloads.",
        "The API uses bcrypt password hashing, JWT authentication, request validation, and ownership checks.",
        "LocalStack test credentials and the Compose JWT value are development-only; they must not be used in production.",
        "No paid AWS resource was deployed. MySQL runs locally instead of RDS; EC2 and EBS are simulated.",
        "The only compute/storage cost for the demonstrated setup is local computer and Docker resource use; no AWS bill is incurred by these simulation resources.",
    ])
    P("The Compose configuration sets LocalStack PERSISTENCE=0. Recreating the LocalStack container may lose emulated objects; the ready hook recreates configured resources, but test uploads must be repeated to produce fresh evidence. The MySQL data volume is separate.")

    H("7. Testing and verification")
    T(
        ["Check", "Observed result", "Evidence"],
        [
            ("Docker Compose services", "db, localstack, backend, frontend running; LocalStack and MySQL healthy", "localstack-simulation-output.txt"),
            ("LocalStack APIs", "S3, Lambda, IAM, and EC2 reported running", "simulation transcript; health screenshot"),
            ("Database", "MySQL query succeeded; schema tables were present", "localstack-simulation-output.txt"),
            ("API and frontend", "Both returned HTTP 200", "simulation transcript; application screenshots"),
            ("Private S3 upload", "Source PNG present; all four public-access-block values true", "localstack-simulation-output.txt"),
            ("S3 to Lambda integration", "Matching log for uploaded key reported status created", "localstack-simulation-output.txt"),
            ("Thumbnail retrieval", "JPEG metadata present; download HTTP 200, 17,815 bytes", "localstack-simulation-output.txt"),
            ("Simulated EC2/EBS", "Instance, 8 GiB gp2 volume, and completed snapshot listed", "localstack-simulation-output.txt"),
            ("Lambda unit suite", "2 passed, 0 failed", "submission-test-results.txt"),
            ("Backend API integration suite", "6 passed, 0 failed", "submission-test-results.txt"),
        ],
        [1.3 * inch, 3.3 * inch, 2.1 * inch],
    )
    P("The end-to-end evidence was captured by running simulate-localstack.ps1. It ended with RESULT: THUMBNAIL CREATED and exit code 0. Test results above are from actual commands executed against the running local stack.")

    H("8. Challenges, limitations, and future work")
    B([
        "LocalStack is an emulator; its EC2/EBS records do not host the API and do not represent real infrastructure.",
        "MySQL in Docker replaces RDS; managed database features are not tested.",
        "LocalStack PERSISTENCE=0 means uploaded test objects may disappear if its container is recreated.",
        "A Sequelize initialization-order issue was corrected by loading Folder before Photo so the folder table exists before the photos foreign key is synchronized.",
        "Future work: capture the required 5-7 minute demo, complete member contribution details, and optionally add migration-based schema versioning and more UI/API end-to-end tests.",
    ])
    H("9. Conclusion")
    P("The existing Photo Gallery was preserved and extended for a local AWS simulation. The latest recorded run verified the Docker services, MySQL, API, frontend, private S3 bucket, S3 event, Lambda thumbnail generation, IAM and EC2/EBS simulation records. The work meets the course's LocalStack path without claiming a paid or live AWS deployment.")

    H("10. Team and individual contributions")
    P("The five-person roster below was supplied by the team. Member-specific work allocations were not verified when this report was prepared. Complete these fields truthfully with the members before submission; assignments are intentionally not invented.")
    T(
        ["Member", "Student ID", "Verified individual contribution"],
        [(name, student_id, "Not supplied - confirm actual work before submission.") for name, student_id in TEAM],
        [1.7 * inch, 1.0 * inch, 4.0 * inch],
    )

    H("Appendix A. Submission evidence")
    B([
        "localstack-simulation-output.txt - actual PowerShell simulation transcript.",
        "submission-test-results.txt - actual Lambda and backend test outputs.",
        "screenshots/Verification-localstack-health.png - LocalStack health API screenshot.",
        "screenshots/Verification-backend-health.png - backend health screenshot.",
        "screenshots/Verification-frontend-gallery.png - gallery UI screenshot.",
        "screenshots/Verification-frontend-upload.png - upload UI screenshot.",
        "diagrams/ - use-case, ER, and LocalStack architecture diagrams.",
    ])
    H("Appendix B. Application and service screenshots")
    I("screenshots/Verification-localstack-health.png", "Figure 4. Actual LocalStack health API response from the running emulator.")
    I("screenshots/Verification-backend-health.png", "Figure 5. Backend health endpoint.")
    I("screenshots/Verification-frontend-gallery.png", "Figure 6. Photo Gallery application.")
    I("screenshots/Verification-frontend-upload.png", "Figure 7. Photo upload interface.")
    P("The course guideline also requests a 5-7 minute application demonstration video. The team must record and include that video separately; it is not part of this report-generation output.")

    def draw_page(canvas, pdf_doc):
        canvas.saveState()
        canvas.setFont("Helvetica", 8)
        canvas.setFillColor(colors.HexColor("#516579"))
        canvas.drawString(0.62 * inch, 0.36 * inch, "Photo Gallery | LocalStack simulation; not a live AWS deployment")
        canvas.drawRightString(A4[0] - 0.62 * inch, 0.36 * inch, str(pdf_doc.page))
        canvas.restoreState()

    doc.build(story, onFirstPage=draw_page, onLaterPages=draw_page)


def main():
    make_diagrams()
    build_docx()
    build_pdf()
    print("Generated:")
    for path in [
        ROOT / "REPORT.docx",
        ROOT / "REPORT.pdf",
        DIAGRAMS / "use-case-diagram.png",
        DIAGRAMS / "er-diagram.png",
        DIAGRAMS / "aws-localstack-architecture.png",
    ]:
        print(f"{path}: {path.stat().st_size} bytes")


if __name__ == "__main__":
    main()
