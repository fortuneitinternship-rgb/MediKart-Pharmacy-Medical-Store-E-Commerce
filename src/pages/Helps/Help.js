
import React, { useState } from "react";

import {
    FaSearch,
    FaShoppingBag,
    FaPills,
    FaTruck,
    FaCreditCard,
    FaUser,
    FaChevronDown,
    FaPhoneAlt,
    FaEnvelope,
    FaComments,
} from "react-icons/fa";

import "./Help.css";

// ========================================
// MEDIKART SUPPORT CONTACT DETAILS
// ========================================

// Enter Admin WhatsApp number with country code.
// Example: 919876543210
// Do not use +, spaces or hyphens.
const ADMIN_WHATSAPP = "9182513854";

const SUPPORT_PHONE = "+919876543210";
const SUPPORT_EMAIL = "support@medikart.com";

const Help = () => {

    const [search, setSearch] = useState("");
    const [openFaq, setOpenFaq] = useState(null);

    // ========================================
    // HELP CATEGORIES
    // ========================================

    const categories = [
        {
            icon: <FaShoppingBag />,
            title: "Orders",
            text: "Track, cancel or manage your orders",
        },
        {
            icon: <FaPills />,
            title: "Medicines",
            text: "Get help with medicines and prescriptions",
        },
        {
            icon: <FaTruck />,
            title: "Delivery",
            text: "Check delivery status and information",
        },
        {
            icon: <FaCreditCard />,
            title: "Payments",
            text: "Payment and refund related queries",
        },
        {
            icon: <FaUser />,
            title: "Account",
            text: "Manage your MediKart account",
        },
    ];

    // ========================================
    // FREQUENTLY ASKED QUESTIONS
    // ========================================

    const faqs = [
        {
            question: "How can I place an order?",
            answer:
                "Browse medicines or healthcare products, add the required products to your cart and click Checkout. Enter your delivery details and select your preferred payment method.",
        },
        {
            question: "How can I track my order?",
            answer:
                "Go to your Orders section and select the order you want to track. You can view the current order status and delivery information there.",
        },
        {
            question: "Can I cancel my order?",
            answer:
                "Yes, you can cancel an eligible order from the Orders section before it reaches the shipping stage.",
        },
        {
            question: "How long does delivery take?",
            answer:
                "Delivery time depends on your location and the selected delivery option. You can see the estimated delivery date during checkout.",
        },
        {
            question: "How can I reset my password?",
            answer:
                "On the Login page, click Forgot Password and follow the instructions to reset your password.",
        },
        {
            question: "What payment methods are available?",
            answer:
                "MediKart can support multiple payment methods such as UPI, cards, net banking and Cash on Delivery, depending on availability.",
        },
        {
            question: "How can I contact MediKart support?",
            answer:
                "You can contact our support team through phone, email or WhatsApp using the contact options available on this page.",
        },
    ];

    // ========================================
    // SEARCH FAQ
    // ========================================

    const filteredFaqs = faqs.filter((faq) =>
        `${faq.question} ${faq.answer}`
            .toLowerCase()
            .includes(search.trim().toLowerCase())
    );

    // ========================================
    // FAQ OPEN / CLOSE
    // ========================================

    const toggleFaq = (index) => {
        setOpenFaq((previous) =>
            previous === index ? null : index
        );
    };

    // ========================================
    // DIRECT WHATSAPP CHAT
    // ========================================

    const handleWhatsAppChat = () => {

        // Validate Admin WhatsApp number
        if (
            !ADMIN_WHATSAPP ||
            ADMIN_WHATSAPP.includes("X") ||
            !/^\d{10,15}$/.test(ADMIN_WHATSAPP)
        ) {
            alert(
                "Please configure the MediKart Admin WhatsApp number first."
            );
            return;
        }

        // Pre-filled WhatsApp message
        const message =
            "Hello MediKart Admin! 👋\n\n" +
            "I need help with my MediKart account.\n" +
            "Please assist me with my query.\n\n" +
            "Thank you!";

        // Encode message
        const encodedMessage = encodeURIComponent(message);

        // Direct WhatsApp URL
        const whatsappURL =
            `https://wa.me/${ADMIN_WHATSAPP}?text=${encodedMessage}`;

        // Open WhatsApp
        window.open(
            whatsappURL,
            "_blank",
            "noopener,noreferrer"
        );
    };

    // ========================================
    // PHONE SUPPORT
    // ========================================

    const handlePhoneCall = () => {
        window.location.href = `tel:${SUPPORT_PHONE}`;
    };

    // ========================================
    // EMAIL SUPPORT
    // ========================================

    const handleEmailSupport = () => {
        window.location.href = `mailto:${SUPPORT_EMAIL}`;
    };

    // ========================================
    // MAIN UI
    // ========================================

    return (
        <div className="help-page">

            {/* HEADER SECTION */}

            <section className="help-header">

                <h1>How can we help you?</h1>

                <p>
                    Find answers to your questions or get in touch
                    with MediKart Support.
                </p>

                <div className="help-search">

                    <FaSearch />

                    <input
                        type="text"
                        placeholder="Search for help..."
                        value={search}
                        onChange={(e) => {
                            setSearch(e.target.value);
                            setOpenFaq(null);
                        }}
                        aria-label="Search frequently asked questions"
                    />

                </div>

            </section>

            {/* MAIN HELP CONTAINER */}

            <section className="help-container">

                {/* HELP CATEGORIES */}

                <div className="help-category-section">

                    <h2>How can we help?</h2>

                    <div className="help-categories">

                        {categories.map((category) => (

                            <div
                                className="help-category-card"
                                key={category.title}
                            >

                                <div className="help-category-icon">
                                    {category.icon}
                                </div>

                                <div className="help-category-content">

                                    <h3>{category.title}</h3>

                                    <p>{category.text}</p>

                                </div>

                            </div>

                        ))}

                    </div>

                </div>

                {/* FAQ SECTION */}

                <div className="faq-section">

                    <h2>Frequently Asked Questions</h2>

                    {filteredFaqs.length > 0 ? (

                        filteredFaqs.map((faq, index) => (

                            <div
                                className="faq-item"
                                key={faq.question}
                            >

                                <button
                                    type="button"
                                    className="faq-question"
                                    onClick={() => toggleFaq(index)}
                                    aria-expanded={openFaq === index}
                                >

                                    <span>{faq.question}</span>

                                    <FaChevronDown
                                        className={
                                            openFaq === index
                                                ? "faq-arrow open"
                                                : "faq-arrow"
                                        }
                                    />

                                </button>

                                {openFaq === index && (

                                    <div className="faq-answer">

                                        <p>{faq.answer}</p>

                                    </div>

                                )}

                            </div>

                        ))

                    ) : (

                        <div className="no-faq">

                            <FaSearch />

                            <p>
                                No results found for "{search}"
                            </p>

                            <button
                                type="button"
                                onClick={() => setSearch("")}
                            >
                                Clear Search
                            </button>

                        </div>

                    )}

                </div>

                {/* CONTACT SUPPORT SECTION */}

                <section className="contact-support">

                    <h2>Still need help?</h2>

                    <p>
                        Our support team is ready to help you
                        with your MediKart experience.
                    </p>

                    <div className="support-options">

                        {/* PHONE SUPPORT */}

                        <div className="support-card">

                            <div className="support-icon phone-icon">
                                <FaPhoneAlt />
                            </div>

                            <h3>Call Us</h3>

                            <p>
                                Mon - Sat, 9 AM - 8 PM
                            </p>

                            <button
                                type="button"
                                className="support-link"
                                onClick={handlePhoneCall}
                            >
                                {SUPPORT_PHONE}
                            </button>

                        </div>

                        {/* EMAIL SUPPORT */}

                        <div className="support-card">

                            <div className="support-icon email-icon">
                                <FaEnvelope />
                            </div>

                            <h3>Email Us</h3>

                            <p>
                                We usually reply within 24 hours
                            </p>

                            <button
                                type="button"
                                className="support-link"
                                onClick={handleEmailSupport}
                            >
                                {SUPPORT_EMAIL}
                            </button>

                        </div>

                        {/* WHATSAPP SUPPORT */}

                        <div className="support-card">

                            <div className="support-icon whatsapp-icon">
                                <FaComments />
                            </div>

                            <h3>WhatsApp Support</h3>

                            <p>
                                Chat directly with MediKart Admin
                            </p>

                            <button
                                type="button"
                                className="chat-button"
                                onClick={handleWhatsAppChat}
                            >

                                <FaComments />

                                Start Chat

                            </button>

                        </div>

                    </div>

                </section>

            </section>

        </div>
    );
};

export default Help;
