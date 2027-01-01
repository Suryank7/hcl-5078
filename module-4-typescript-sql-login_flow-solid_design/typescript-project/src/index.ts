//type inference

const name = "John Doe";
const age = 29;
const salary = [3244, 54645, 435435];

const sayHello = (arg: string) => console.log(`Hello ${arg}`);
sayHello("Rohit");


//write a hello function to take name and age and show both information

function hello(name: string, age: number): void {
  console.log(`Hello, my name is ${name}.`);
  console.log(`My age is ${age}.`);
}

hello("Suryank", 22); 

// string number, boolean, bitint, synbol, null, undefined(basic types)
//     object, union, generic, any, unknown, conditional types

let uname: string | null = "Rajiv";
uname = null;

const user: string | undefined = users.find((name) => name === "C");
console.log(user);

