import os
from datetime import datetime
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_CENTER, TA_RIGHT, TA_LEFT

STATIC_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "static")
RECEIPTS_DIR = os.path.join(STATIC_DIR, "receipts")
os.makedirs(RECEIPTS_DIR, exist_ok=True)

class PDFReceiptGenerator:
    @staticmethod
    def generate_receipt(
        invoice_id: str,
        institute_name: str,
        student_name: str,
        parent_phone: str,
        batch_name: str,
        amount_paid: float,
        amount_due: float,
        payment_date: str,
        payment_ref: str,
        item_title: str = "Monthly Tuition Fee"
    ) -> str:
        """
        Builds a crisp, professional A4 fee receipt using ReportLab.
        Returns the local relative static URL.
        """
        filename = f"receipt_{invoice_id}.pdf"
        filepath = os.path.join(RECEIPTS_DIR, filename)

        doc = SimpleDocTemplate(
            filepath,
            pagesize=letter,
            rightMargin=40,
            leftMargin=40,
            topMargin=40,
            bottomMargin=40
        )

        styles = getSampleStyleSheet()
        
        # Custom styles
        header_title = ParagraphStyle(
            'HeaderTitle',
            parent=styles['Normal'],
            fontName='Helvetica-Bold',
            fontSize=22,
            leading=26,
            textColor=colors.HexColor("#1e293b"),
            alignment=TA_CENTER
        )
        sub_title = ParagraphStyle(
            'SubTitle',
            parent=styles['Normal'],
            fontName='Helvetica',
            fontSize=11,
            leading=14,
            textColor=colors.HexColor("#64748b"),
            alignment=TA_CENTER
        )
        receipt_badge = ParagraphStyle(
            'ReceiptBadge',
            parent=styles['Normal'],
            fontName='Helvetica-Bold',
            fontSize=14,
            leading=18,
            textColor=colors.HexColor("#0f766e"),
            alignment=TA_CENTER
        )
        normal_bold = ParagraphStyle(
            'NormalBold',
            parent=styles['Normal'],
            fontName='Helvetica-Bold',
            fontSize=10,
            textColor=colors.HexColor("#334155")
        )
        normal_text = ParagraphStyle(
            'NormalText',
            parent=styles['Normal'],
            fontName='Helvetica',
            fontSize=10,
            textColor=colors.HexColor("#475569")
        )

        elements = []

        # Institute Branding Header
        elements.append(Paragraph(institute_name.upper(), header_title))
        elements.append(Paragraph("Smart Coaching Management & POS System", sub_title))
        elements.append(Spacer(1, 10))
        elements.append(HRFlowable(width="100%", thickness=2, color=colors.HexColor("#0f766e"), spaceAfter=15))

        elements.append(Paragraph("OFFICIAL FEE RECEIPT (PAID)", receipt_badge))
        elements.append(Spacer(1, 15))

        # Receipt Meta details Table
        meta_data = [
            [
                Paragraph(f"<b>Receipt No:</b> REC-{invoice_id[:8].upper()}", normal_text),
                Paragraph(f"<b>Date:</b> {payment_date}", normal_text)
            ],
            [
                Paragraph(f"<b>Payment Mode:</b> UPI / Razorpay Direct", normal_text),
                Paragraph(f"<b>Transaction Ref:</b> {payment_ref[:16]}", normal_text)
            ],
            [
                Paragraph(f"<b>Student Name:</b> <b>{student_name}</b>", normal_text),
                Paragraph(f"<b>Parent Contact:</b> {parent_phone}", normal_text)
            ],
            [
                Paragraph(f"<b>Enrolled Batch:</b> {batch_name}", normal_text),
                Paragraph(f"<b>Payment Status:</b> <font color='#16a34a'><b>CONFIRMED & CLEARED</b></font>", normal_text)
            ]
        ]
        meta_table = Table(meta_data, colWidths=[260, 260])
        meta_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor("#f8fafc")),
            ('PADDING', (0, 0), (-1, -1), 6),
            ('BOX', (0, 0), (-1, -1), 1, colors.HexColor("#e2e8f0")),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ]))
        elements.append(meta_table)
        elements.append(Spacer(1, 20))

        # Line Items Table
        items_data = [
            [
                Paragraph("<b>Item Description / Particulars</b>", normal_bold),
                Paragraph("<b>Fee (INR)</b>", normal_bold),
                Paragraph("<b>Paid Amount</b>", normal_bold)
            ],
            [
                Paragraph(f"<b>{item_title}</b><br/><font size='8' color='#64748b'>Batch: {batch_name}</font>", normal_text),
                Paragraph(f"₹{amount_due:,.2f}", normal_text),
                Paragraph(f"<b>₹{amount_paid:,.2f}</b>", normal_bold)
            ],
            [
                Paragraph("<b>Total Cleared</b>", normal_bold),
                Paragraph("", normal_text),
                Paragraph(f"<b><font color='#0f766e' size='11'>₹{amount_paid:,.2f}</font></b>", normal_bold)
            ],
            [
                Paragraph("<b>Outstanding Balance Due</b>", normal_bold),
                Paragraph("", normal_text),
                Paragraph("<b>₹0.00</b>", normal_bold)
            ]
        ]

        items_table = Table(items_data, colWidths=[280, 120, 120])
        items_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#f1f5f9")),
            ('BOX', (0, 0), (-1, -1), 1, colors.HexColor("#cbd5e1")),
            ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#e2e8f0")),
            ('PADDING', (0, 0), (-1, -1), 8),
            ('ALIGN', (1, 0), (-1, -1), 'RIGHT'),
        ]))
        elements.append(items_table)
        elements.append(Spacer(1, 30))

        # Footer & Digital Signature
        footer_data = [
            [
                Paragraph("<i>Note: This is a system-generated electronic receipt.<br/>No physical signature is required.</i>", normal_text),
                Paragraph(f"<b>For {institute_name}</b><br/><br/><font color='#0f766e'>[ Digitally Verified & Authorized ]</font>", ParagraphStyle('Auth', parent=normal_text, alignment=TA_RIGHT))
            ]
        ]
        footer_table = Table(footer_data, colWidths=[300, 220])
        footer_table.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ]))
        elements.append(footer_table)

        doc.build(elements)
        return f"/static/receipts/{filename}"
