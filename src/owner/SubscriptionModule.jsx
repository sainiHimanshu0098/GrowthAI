import React from "react";
import LegacySubscriptionModule from "./LegacySubscriptionModule.jsx";
import SubscriptionPurchase from "./SubscriptionPurchase.jsx";
export default function SubscriptionModule(props) {
  return (
    <>
      <LegacySubscriptionModule {...props} />
      <SubscriptionPurchase {...props} />
    </>
  );
}
