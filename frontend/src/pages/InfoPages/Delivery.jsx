import React from "react";
import { Helmet } from "react-helmet-async";
import "./InfoPages.css";

const Delivery = () => (
  <main className="info-page-container">
    <Helmet>
      <title>Delivery & Fulfilment | Elevoni Farms</title>
      <meta name="description" content="Learn how to confirm availability, price and delivery arrangements with Elevoni before ordering." />
    </Helmet>
    <p className="info-page-eyebrow">Delivery & fulfilment</p>
    <h1>Confirm the details before you order.</h1>
    <p className="info-page-subtitle">
      Delivery availability, timing and cost depend on the product, quantity and destination. Contact Elevoni to confirm the arrangements for your specific request before making payment.
    </p>

    <div className="info-callout-box">
      <h3>Availability is confirmed before payment</h3>
      <p>
        Submit your order through Elevoni. Our team confirms availability and delivery charges within 2 days, then contacts you to complete payment through the platform. Do not pay a vendor directly outside the agreed Elevoni process.
      </p>
    </div>

    <h2>For smoked catfish orders</h2>
    <ol>
      <li>Choose the quantity you need from the direct catalogue.</li>
      <li>Provide the destination and any timing requirements when contacting Elevoni.</li>
      <li>Confirm availability, final price, delivery cost and expected timing with the team.</li>
      <li>At handover, check the product and quantity against the agreed order and report any concern promptly.</li>
    </ol>

    <h2>For marketplace listings</h2>
    <p>
      Add products to your order and submit your delivery details. Elevoni confirms current availability and the delivery fee before enabling Paystack payment. The sale is recorded after successful delivery.
    </p>

    <h2>Need to confirm an arrangement?</h2>
    <p>Contact Elevoni with the product, quantity and delivery location so the team can respond to your specific request.</p>
  </main>
);

export default Delivery;
