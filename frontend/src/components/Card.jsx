import React from "react";
export default function Card({ icon: Icon, title, children }) {
  return (
    <section>
      <h2>
        <span>
          <Icon size={21} />
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}
