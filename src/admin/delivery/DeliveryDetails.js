import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { deliveryApi } from "../services/deliveryApi";
import { maskPhone } from "../../utils/maskContactDetails";

const PROGRESS_STEPS = [
    "Order Placed",
    "Order Confirmed",
    "Packed",
    "Shipped",
    "Out for Delivery",
    "Delivered",
];

export default function DeliveryDetails() {
    const { id } = useParams();
    const [delivery, setDelivery] = useState(null);
    const [error, setError] = useState("");

    useEffect(() => {
        deliveryApi.getById(id)
            .then(setDelivery)
            .catch((err) => setError(err.message));
    }, [id]);

    if (error) return <p>{error}</p>;
    if (!delivery) return <p>Loading delivery details...</p>;

    const currentIndex = PROGRESS_STEPS.indexOf(delivery.status);
    const isFailedOrCancelled = ["Delivery Failed", "Cancelled"].includes(delivery.status);

    return (
        <div className="delivery-page">
            <h1>Delivery Tracking</h1>
            <h3>Order #{delivery.order_number || delivery.order_id}</h3>
            <p>Tracking ID: {delivery.tracking_id}</p>
            <p>Customer: {delivery.customer_name || "N/A"}</p>
            <p>Delivery Partner: {delivery.delivery_person || "Not Assigned"}</p>
            <p>Phone: {maskPhone(delivery.customer_phone)}</p>
            <p>Address: {delivery.delivery_address || "N/A"}</p>

            <h3>Delivery Progress</h3>

            {PROGRESS_STEPS.map((step, index) => (
                <div key={step} className="delivery-step">
                    <span>{!isFailedOrCancelled && index <= currentIndex ? "✓" : "○"}</span>
                    {step}
                </div>
            ))}

            <p>Current Status: {delivery.status}</p>
            <p>
                Estimated Delivery:{" "}
                {delivery.estimated_delivery
                    ? new Date(delivery.estimated_delivery).toLocaleString()
                    : "Not available"}
            </p>
        </div>
    );
}
