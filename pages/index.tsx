import cn from "classnames";
import * as React from "react";

const emojis = ["🚀", "🎁", "🎯", "🌮", "👑", "🐝", "🍣", "🏈"];

export default function IndexPage() {
  const [selectedEmojis, setSelectedEmojis] = React.useState([]);

  return (
    <div
      className="h-screen flex flex-col items-center justify-center space-y-12 select-none font-sans antialiased"
      style={{ background: "#EFF4F8" }}
    >
      <div
        className="rounded-xl shadow-md bg-white p-16 flex flex-col items-center"
        style={{ maxWidth: 475 }}
      >
        <div
          className="rounded-full h-24 w-24 flex items-center justify-center text-5xl"
          style={{ background: "#EFF4F8" }}
        >
          🔑
        </div>

        <div className="mt-6 font-semibold text-xl">
          Two-Step Authentication
        </div>
        <div className="mt-2 text-muted text-gray-400 text-center w-2/3">
          Tap the emojis in the order they were texted to you.
        </div>

        <div className="mt-8 grid grid-cols-4 gap-4 w-72">
          {emojis.map((emoji, key) => {
            return (
              <div
                key={key}
                className={cn(
                  "h-16 w-16 flex items-center justify-center rounded-xl text-4xl border cursor-pointer focus:outline-none relative overflow-hidden",
                  {
                    "ring ring-blue-400 border-blue-500": selectedEmojis.includes(
                      emoji
                    ),
                  }
                )}
                onClick={() => {
                  if (selectedEmojis.includes(emoji)) {
                    setSelectedEmojis(
                      selectedEmojis.filter((e) => e !== emoji)
                    );
                  } else {
                    setSelectedEmojis(selectedEmojis.concat(emoji));
                  }
                }}
              >
                <div>{emoji}</div>

                {selectedEmojis.includes(emoji) && (
                  <div className="absolute bg-blue-500 text-white text-sm -bottom-1 -right-1 h-6 w-6 font-bold text-center rounded pr-1 pb-1">
                    {selectedEmojis.indexOf(emoji) + 1}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <button className="mt-6 rounded-xl text-center p-4 text-white text-xl cursor-pointer outline-none focus:outline-none w-72 bg-blue-500 font-semibold">
          Submit
        </button>
      </div>

      <div className="text-gray-400 cursor-pointer">
        Enter backup code instead
      </div>
    </div>
  );
}
