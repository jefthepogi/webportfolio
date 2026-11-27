import { useEffect, useState } from "react";
import "../styles/datetime.css"

function getDateNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export function Clock() {
    const now = getDateNow();

    const seconds = now.getSeconds();
    const mins = now.getMinutes();
    const hour = now.getHours();
  
    const secondsDegrees = (seconds / 60) * 360 + 90;
    const minsDegrees = (mins / 60) * 360 + (seconds / 60) * 6 + 90;
    const hourDegrees = (hour / 12) * 360 + (mins / 60) * 30 + 90;

    return (
        <div className="clock masked-pentagon-link">
          <div className="outer-clock-face">
            <div className="marking marking-one" />
            <div className="marking marking-two" />
            <div className="marking marking-three" />
            <div className="marking marking-four" />
            <div className="inner-clock-face">
              <div
                className="hand hour-hand"
                style={{ transform: `rotate(${hourDegrees}deg)` }}
              />
              <div
                className="hand min-hand"
                style={{ transform: `rotate(${minsDegrees}deg)` }}
              />
              <div
                className="hand second-hand"
                style={{ transform: `rotate(${secondsDegrees}deg)` }}
              />
            </div>
          </div>
        </div>
    );
}

export function Calendar() {
  const now = getDateNow();

  const month = now.toLocaleString('default', { month: 'long' }).slice(0, 3).toUpperCase(); // Get the shorthand of the month
  const day = now.toLocaleString('default', { weekday: 'long' }).slice(0, 3).toLowerCase(); // Get day (e.g., thu)

  return (
      <div className="calendar">
        <span>{month}. {now.getDate()}, {day}</span> {/* fix */}
        <span>{now.getFullYear()}</span>
      </div>
  );
}