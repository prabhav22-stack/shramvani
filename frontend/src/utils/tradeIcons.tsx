import React from "react";
import {
  Briefcase,
  Car,
  Hammer,
  HardHat,
  Home,
  Paintbrush,
  Wrench,
  Zap,
} from "lucide-react";
import { TradeIconKey } from "./format";

export const TradeIcon: React.FC<{ iconKey: TradeIconKey; className?: string }> = ({
  iconKey,
  className = "w-4 h-4",
}) => {
  switch (iconKey) {
    case "painting":
      return <Paintbrush className={className} />;
    case "electrical":
      return <Zap className={className} />;
    case "plumbing":
      return <Wrench className={className} />;
    case "masonry":
      return <HardHat className={className} />;
    case "carpentry":
      return <Hammer className={className} />;
    case "driving":
      return <Car className={className} />;
    case "domestic":
      return <Home className={className} />;
    default:
      return <Briefcase className={className} />;
  }
};
