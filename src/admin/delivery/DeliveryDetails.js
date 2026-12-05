
import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { deliveryApi } from "../../services/deliveryApi";
import { maskPhone } from "../../utils/maskContactDetails";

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

    const steps = [
        "Pending",
        "Confirmed",
        "Packed",
        "Shipped",
        "Out for Delivery",
        "Delivered",
    ];

    return (
        <div className="delivery-page">
            <h1>Delivery Tracking</h1>
            <h3>Order #{delivery.order_id}</h3>
            <p>Tracking ID: {delivery.tracking_id}</p>
            <p>Customer: {delivery.customer_name || "N/A"}</p>
            <p>Delivery Partner: {delivery.delivery_person || "Not Assigned"}</p>
            <p>Phone: {maskPhone(delivery.delivery_phone)}</p>
            <p>Address: {delivery.delivery_address || "N/A"}</p>

            <h3>Delivery Progress</h3>

            {steps.map((step, index) => {
                const current = steps.indexOf(delivery.status);
                return (
                    <div key={step} className="delivery-step">
                        <span>{index <= current ? "✓" : "○"}</span>
                        {step}
                    </div>
                );
            })}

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
