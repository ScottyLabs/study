import axios, { type AxiosAdapter } from "axios";
import { afterEach, describe, expect, it } from "vitest";

import { getAllCourses } from "./profileService";

const originalAdapter = axios.defaults.adapter;

afterEach(() => {
  axios.defaults.adapter = originalAdapter;
});

describe("course catalog Axios integration", () => {
  it("decodes the catalog response through the installed Axios version", async () => {
    const courses = [
      { id: "15112", courseID: "15-112", name: "Fundamentals of Programming" },
    ];
    const adapter: AxiosAdapter = async (config) => {
      expect(config.method).toBe("get");
      expect(config.url).toBe("https://course.apis.scottylabs.org/courses/all");
      return {
        config,
        data: JSON.stringify(courses),
        headers: { "content-type": "application/json" },
        status: 200,
        statusText: "OK",
      };
    };
    axios.defaults.adapter = adapter;

    await expect(getAllCourses()).resolves.toEqual(courses);
  });
});
